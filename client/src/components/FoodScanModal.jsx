import React, { useEffect, useRef, useState } from 'react';
import { Camera, ImagePlus, ScanLine, Trash2, TriangleAlert } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import api from '../utils/api';
import { canReplace, isReady, portionOf, replaceFood, shrinkPhoto, toMeal, totalOf } from '../utils/foodScan';
import { searchFoods } from '../utils/search';
import { englishName } from '../i18n/names';
import { NumberBox } from './LocalInputs';
import { Modal, ModalFooter, ModalForm } from './Modal';
import { Choices, FormError, SuggestField, Summary } from './FormKit';
import { FoodSource, FoodThumb } from './FoodInfo';
import { Button } from './Button';
import { DateInput } from './DateInput';
import { Logo } from './Logo';

const MEAL_TYPES = ['Breakfast', 'Lunch', 'Dinner', 'Snack'];
const ERRORS = ['empty', 'unreadable', 'limit', 'busy', 'unavailable', 'signIn'];
// Without a touch screen "take a photo" would only open the same file picker.
const hasCamera = () => window.matchMedia('(pointer: coarse)').matches;

// The food's name. Typing a new one offers foods from the database, whose numbers replace the guess.
const ScannedName = ({ food, user, onChange }) => {
  const { t, name, qty } = useLanguage();
  const [typed, setTyped] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (typed.trim().length < 2) {
      setSuggestions([]);
      return undefined;
    }
    let stale = false;
    const timer = setTimeout(async () => {
      try {
        const found = await searchFoods(typed, user);
        if (!stale) setSuggestions(found.filter(canReplace));
      } catch (err) {
        console.error('Failed food search', err);
      }
    }, 150);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [typed, user]);

  return (
    <SuggestField
      className="flex-1 min-w-0"
      label={t('foodScan.food')}
      maxLength={100}
      required
      value={food.name}
      onChange={(text) => {
        setTyped(text);
        // The old food's photo and source no longer fit.
        onChange({ ...food, name: text, table: undefined, photo: undefined });
      }}
      suggestions={suggestions}
      open={open}
      onOpenChange={setOpen}
      onPick={(picked) => {
        setTyped('');
        onChange({ ...replaceFood(food, picked), name: name(picked.name) });
      }}
      renderItem={(item) => (
        <span className="flex items-center gap-3 min-w-0">
          <FoodThumb photo={item.photo} />
          <span className="block min-w-0">
            <span className="block text-sm font-semibold text-primary">{name(item.name)}</span>
            <span className="block text-[13px] text-muted">
              {qty(item.caloriesPer100g, 'kcal')} {t('form.per100').replace('{unit}', t('form.units.gram'))}
            </span>
          </span>
        </span>
      )}
    />
  );
};

// Mounted only while open, so every scan starts clean.
export const FoodScanModal = ({ user, initialDate, initialMealType, onClose, onSaved }) => {
  const { t, language, num, qty, name } = useLanguage();
  const [photo, setPhoto] = useState('');
  const [foods, setFoods] = useState(null);
  const [error, setError] = useState('');
  const [scanning, setScanning] = useState(false);
  const [saving, setSaving] = useState(false);
  const [mealType, setMealType] = useState(initialMealType);
  const [date, setDate] = useState(initialDate);
  const cameraRef = useRef(null);
  const libraryRef = useRef(null);
  const request = useRef(null);

  useEffect(() => () => request.current?.abort(), []);

  const scan = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // the same photo can be chosen again
    if (!file) return;

    const controller = new AbortController();
    request.current = controller;
    setError('');
    setFoods(null);
    setPhoto('');
    setScanning(true);
    try {
      let image;
      try {
        image = await shrinkPhoto(file);
      } catch {
        setError('unreadable');
        return;
      }
      if (controller.signal.aborted) return;
      setPhoto(image);
      const res = await api.post('/meals/scan', { image, language }, { signal: controller.signal });
      const found = res.data?.foods || [];
      if (found.length) setFoods(found.map((food, id) => ({ ...food, id, name: name(food.name) })));
      else setError('empty');
    } catch (err) {
      if (controller.signal.aborted) return;
      const code = err.response?.data?.code;
      setError(ERRORS.includes(code) ? code : 'unavailable');
    } finally {
      if (!controller.signal.aborted) setScanning(false);
    }
  };

  const change = (id, values) => setFoods((list) => list.map((f) => (f.id === id ? { ...f, ...values } : f)));

  const remove = (id) => {
    const rest = foods.filter((f) => f.id !== id);
    setFoods(rest.length ? rest : null);
    if (!rest.length) setPhoto('');
  };

  const confirm = async () => {
    if (saving || !foods.every(isReady)) return;
    setSaving(true);
    setError('');
    const saved = [];
    try {
      for (const food of foods) {
        await api.post('/meals', toMeal({ ...food, name: englishName(language, food.name) }, date, mealType));
        saved.push(food.id);
      }
      onSaved(true);
    } catch (err) {
      console.error('Failed to save scanned food', err);
      setFoods((list) => list.filter((f) => !saved.includes(f.id)));
      setError('saveFailed');
      if (saved.length) onSaved(false);
    } finally {
      setSaving(false);
    }
  };

  // Closing halfway through saving would hide which foods were saved.
  const close = () => {
    if (!saving) onClose();
  };

  const total = foods ? totalOf(foods) : null;
  const macros = (p) =>
    ['protein', 'carbs', 'fat'].map((m) => `${t(`calories.${m}`)} ${qty(p[m], 'g')}`).join(' · ');

  return (
    <Modal isOpen onClose={close} title={t('foodScan.title')} subtitle={t('foodScan.subtitle')} icon={ScanLine} tone="coral" size="md">
      <input ref={cameraRef} type="file" accept="image/*" capture="environment" onChange={scan} className="hidden" data-testid="scan-camera" />
      <input ref={libraryRef} type="file" accept="image/*" onChange={scan} className="hidden" data-testid="scan-library" />

      <div className="flex flex-col gap-5">
        {photo && (
          <img src={photo} alt={t('foodScan.photo')} className={`w-full object-cover rounded-[22px] ${foods ? 'h-36' : 'h-56'}`} />
        )}

        <FormError>{error && t(`foodScan.${error}`)}</FormError>

        {scanning && (
          <div role="status" className="flex items-center justify-center gap-3 py-6 text-sm font-bold text-secondary">
            <Logo size="sm" loading />
            {t('foodScan.scanning')}
          </div>
        )}

        {!scanning && !foods && (
          <>
            {!user ? (
              <p className="text-sm font-semibold text-primary">{t('foodScan.signIn')}</p>
            ) : (
              <>
                <p className="text-sm text-secondary">{t('foodScan.intro')}</p>
                <div className="flex flex-col sm:flex-row gap-2">
                  {hasCamera() && (
                    <Button size="lg" icon={Camera} className="flex-1" onClick={() => cameraRef.current.click()}>
                      {t('foodScan.take')}
                    </Button>
                  )}
                  <Button
                    size="lg"
                    icon={ImagePlus}
                    variant={hasCamera() ? 'outline' : 'primary'}
                    className="flex-1"
                    onClick={() => libraryRef.current.click()}
                  >
                    {t('foodScan.choose')}
                  </Button>
                </div>
                <p className="text-xs text-muted">{t('foodScan.privacy')}</p>
              </>
            )}
          </>
        )}

        {foods && (
          <ModalForm onSubmit={confirm}>
            <p className="text-sm text-secondary">{t('foodScan.estimate')}</p>

            <ul className="space-y-2.5">
              {foods.map((food) => {
                const portion = portionOf(food);
                const unit = t(food.unit === 'ml' ? 'units.ml' : 'units.g');
                return (
                  <li key={food.id} className="p-3 rounded-[22px] bg-subtle space-y-2">
                    <div className="flex items-end gap-2">
                      <FoodThumb photo={food.photo} size="md" />
                      <ScannedName food={food} user={user} onChange={(values) => change(food.id, values)} />
                      <button
                        type="button"
                        onClick={() => remove(food.id)}
                        disabled={saving}
                        className="icon-btn icon-btn-danger"
                        aria-label={`${t('foodScan.remove')}: ${food.name}`}
                        title={t('foodScan.remove')}
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <label className="flex items-center gap-2 text-sm font-bold text-secondary">
                        <NumberBox
                          min="0.1"
                          max="5000"
                          step="any"
                          value={food.amount}
                          onChange={(amount) => change(food.id, { amount })}
                          aria-label={`${t('foodScan.amount')} (${unit}): ${food.name}`}
                          required
                          className="input-base !bg-surface !w-24 font-semibold"
                        />
                        {unit}
                      </label>
                      <span className="text-lg font-extrabold text-primary">{qty(portion.calories, 'kcal')}</span>
                    </div>
                    <p className="text-xs font-semibold text-secondary">{macros(portion)}</p>
                    <FoodSource table={food.table || 'guess'} photo={food.photo} />
                    {food.confidence === 'low' && (
                      <p className="flex items-center gap-1.5 text-xs font-bold text-primary">
                        <TriangleAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        {t('foodScan.unsure')}
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>

            <Summary tone="coral" label={t('foodScan.total')} value={num(total.calories)} unit={t('units.kcal')} note={macros(total)} />

            <Choices
              label={t('calories.mealType')}
              as="segment"
              value={mealType}
              onChange={setMealType}
              options={MEAL_TYPES.map((type) => ({ value: type, label: t(`calories.${type.toLowerCase()}`) }))}
            />
            <DateInput label={t('calories.mealDate')} value={date} onChange={setDate} required />

            <ModalFooter
              submitLabel={t('foodScan.confirm')}
              disabled={!foods.every(isReady)}
              loading={saving}
              cancelLabel={t('foodScan.retake')}
              onCancel={() => libraryRef.current.click()}
            />
          </ModalForm>
        )}
      </div>
    </Modal>
  );
};

export default FoodScanModal;
