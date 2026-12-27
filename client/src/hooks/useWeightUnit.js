import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLanguage } from '../context/LanguageContext';
import { PREFERENCES_APPLIED } from '../utils/preferences';

const LB = 2.20462;
const read = () => localStorage.getItem('lifeos_fitness_unit_system') || 'metric';

/** Weights and heights are saved in kg and cm, and shown in the units chosen on the Workouts page. */
export const useWeightUnit = () => {
  const { t, qty } = useLanguage();
  const [system, setSystem] = useState(read);
  useEffect(() => {
    const reload = () => setSystem(read());
    window.addEventListener(PREFERENCES_APPLIED, reload);
    return () => window.removeEventListener(PREFERENCES_APPLIED, reload);
  }, []);
  const imperial = system === 'imperial';

  const toShown = useCallback((kg) => (kg || kg === 0 ? Math.round(imperial ? kg * LB : kg * 10) / (imperial ? 1 : 10) : ''), [imperial]);
  return useMemo(
    () => ({
      imperial,
      unit: t(imperial ? 'units.lb' : 'units.kg'),
      heightUnit: t(imperial ? 'units.in' : 'units.cm'),
      stepBy: imperial ? 5 : 2.5,
      toShown,
      toKg: (value) => (value === '' || value === null ? null : Math.round((imperial ? value / LB : Number(value)) * 100) / 100),
      heightToShown: (cm) => (cm ? Math.round((imperial ? cm / 2.54 : cm) * 10) / 10 : ''),
      heightToCm: (value) => (value === '' || value === null ? null : Math.round((imperial ? value * 2.54 : Number(value)) * 10) / 10),
      weight: (kg) => qty(toShown(kg), imperial ? 'lb' : 'kg'),
    }),
    [imperial, t, qty, toShown]
  );
};
