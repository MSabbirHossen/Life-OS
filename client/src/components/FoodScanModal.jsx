import React, { useEffect, useRef, useState } from 'react';
import { Camera, ImagePlus, Trash2, TriangleAlert } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { formatNumber } from '../utils/hijri';
import api from '../utils/api';
import { isReady, portionOf, shrinkPhoto, toMeal, totalOf } from '../utils/foodScan';
import { Modal } from './Modal';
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

  const confirm = async (e) => {
    e.preventDefault();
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
  const field = 'w-full h-11 px-3 rounded-2xl bg-surface border border-theme text-sm font-bold text-primary focus:outline-none focus:border-accent';

  return (
    <Modal isOpen onClose={close} title={t('foodScan.title')} subtitle={t('foodScan.subtitle')}>
      <input ref={cameraRef} type="file" accept="image/*" capture="environment" onChange={scan} className="hidden" data-testid="scan-camera" />
      <input ref={libraryRef} type="file" accept="image/*" onChange={scan} className="hidden" data-testid="scan-library" />

      <div className="space-y-4">
        {photo && (
          <img src={photo} alt={t('foodScan.photo')} className={`w-full object-cover rounded-[22px] ${foods ? 'h-36' : 'h-56'}`} />
        )}

        {error && (
          <p role="alert" className="flex items-start gap-2 p-3 rounded-2xl bg-subtle text-sm font-semibold text-primary">
            <TriangleAlert className="w-4 h-4 mt-0.5 shrink-0 text-[var(--color-danger)]" aria-hidden="true" />
            {t(`foodScan.${error}`)}
          </p>
        )}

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
          <form onSubmit={confirm} className="space-y-4">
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
                        className={`${field} flex-1 min-w-0`}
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
                          className={`${field} max-w-24`}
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

            <div className="flex items-center justify-between gap-3 px-1">
              <div>
                <p className="text-sm font-bold text-secondary">{t('foodScan.total')}</p>
                <p className="text-xs font-semibold text-secondary">{macros(total)}</p>
              </div>
              <span className="text-2xl font-extrabold text-primary shrink-0">{num(total.calories)} kcal</span>
            </div>

            <div role="group" aria-label={t('calories.mealType')} className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {MEAL_TYPES.map((type) => (
                <button
                  type="button"
                  key={type}
                  aria-pressed={mealType === type}
                  onClick={() => setMealType(type)}
                  className={`min-h-10 py-2 px-2 rounded-2xl border text-xs font-bold cursor-pointer transition-colors ${
                    mealType === type ? 'bg-accent/15 border-accent text-accent' : 'bg-surface border-theme text-secondary hover:text-primary'
                  }`}
                >
                  {t(`calories.${type.toLowerCase()}`)}
                </button>
              ))}
            </div>
            <DateInput label={t('calories.mealDate')} value={date} onChange={setDate} required />

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
              <Button variant="outline" icon={ImagePlus} disabled={saving} onClick={() => libraryRef.current.click()}>
                {t('foodScan.retake')}
              </Button>
              <Button type="submit" loading={saving} disabled={!foods.every(isReady)}>
                {t('foodScan.confirm')}
              </Button>
            </div>
          </form>
        )}
      </div>
    </Modal>
  );
};

export default FoodScanModal;
