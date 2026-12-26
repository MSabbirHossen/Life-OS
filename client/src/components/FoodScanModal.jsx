import React, { useEffect, useRef, useState } from 'react';
import { Camera, ImagePlus, ScanLine, Trash2, TriangleAlert } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { formatNumber } from '../utils/hijri';
import api from '../utils/api';
import { isReady, portionOf, shrinkPhoto, toMeal, totalOf } from '../utils/foodScan';
import { Modal, ModalFooter, ModalForm } from './Modal';
import { Choices, FormError, Summary } from './FormKit';
import { Button } from './Button';
import { DateInput } from './DateInput';
import { Logo } from './Logo';

const MEAL_TYPES = ['Breakfast', 'Lunch', 'Dinner', 'Snack'];
const ERRORS = ['empty', 'unreadable', 'limit', 'busy', 'unavailable', 'signIn'];
// Without a touch screen "take a photo" would only open the same file picker.
const hasCamera = () => window.matchMedia('(pointer: coarse)').matches;

// Mounted only while open, so every scan starts clean.
export const FoodScanModal = ({ user, initialDate, initialMealType, onClose, onSaved }) => {
  const { t, language } = useLanguage();
  const num = (n) => formatNumber(n, language);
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
      if (found.length) setFoods(found.map((food, id) => ({ ...food, id })));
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
        await api.post('/meals', toMeal(food, date, mealType));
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
    `${t('calories.protein')} ${num(p.protein)}g · ${t('calories.carbs')} ${num(p.carbs)}g · ${t('calories.fat')} ${num(p.fat)}g`;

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
                const unit = food.unit === 'ml' ? 'ml' : 'g';
                return (
                  <li key={food.id} className="p-3 rounded-[22px] bg-subtle space-y-2">
                    <div className="flex items-center gap-2">
                      <input
                        value={food.name}
                        onChange={(e) => change(food.id, { name: e.target.value })}
                        aria-label={t('foodScan.food')}
                        maxLength={100}
                        required
                        className="input-base !bg-surface flex-1 min-w-0 font-semibold"
                      />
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
                        <input
                          type="number"
                          inputMode="decimal"
                          min="0.1"
                          max="5000"
                          step="any"
                          value={food.amount}
                          onChange={(e) => change(food.id, { amount: e.target.value })}
                          aria-label={`${t('foodScan.amount')} (${unit}): ${food.name}`}
                          required
                          className="input-base !bg-surface !w-24 font-semibold"
                        />
                        {unit}
                      </label>
                      <span className="text-lg font-extrabold text-primary">{num(portion.calories)} kcal</span>
                    </div>
                    <p className="text-xs font-semibold text-secondary">{macros(portion)}</p>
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

            <Summary tone="coral" label={t('foodScan.total')} value={num(total.calories)} unit="kcal" note={macros(total)} />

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
