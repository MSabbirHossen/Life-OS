import React, { useState, useEffect } from 'react';
import { Calculator } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import {
  ACTIVITY_MULTIPLIERS,
  GOAL_OFFSETS,
  MACRO_SPLIT_PRESETS,
  calculateCalorieBudget,
  calculateMacroTargets,
  getSavedMacroSettings,
  saveMacroSettings,
} from '../utils/calorieCalculator';
import api from '../utils/api';
import { getFormattedDate } from '../utils/dateHelpers';
import { notifyUpdated, notifyError, notifyGuestAction } from '../utils/alerts';
import { Choices, LabelAction, NumberField, Summary } from './FormKit';
import { Modal, ModalFooter, ModalForm } from './Modal';

const Macro = ({ label, grams, percent }) => (
  <div className="min-w-0 rounded-2xl bg-surface px-3 py-2.5 text-primary">
    <span className="block text-[13px] text-secondary truncate">{label}</span>
    <span className="block text-lg font-extrabold leading-tight">{grams}</span>
    <span className="block text-[13px] text-muted">{percent}</span>
  </div>
);

export const CalorieCalculatorModal = ({ isOpen, onClose, onApplied, onOpenDocs }) => {
  const { t, num, percent, qty } = useLanguage();
  const { user } = useAuth();
  const [saved, setSaved] = useState(() => getSavedMacroSettings());
  const body = saved?.bodyProfile || {};

  const [gender, setGender] = useState(body.gender || 'male');
  const [weightKg, setWeightKg] = useState(body.weightKg || '');
  const [heightCm, setHeightCm] = useState(body.heightCm ?? '');
  const [age, setAge] = useState(body.age ?? '');
  const [activityLevel, setActivityLevel] = useState(body.activityLevel || 'moderate');
  const [goal, setGoal] = useState(body.goal || 'maintain');
  const [macroPreset, setMacroPreset] = useState(saved?.presetId || 'balanced');

  // Opens with the latest targets: they may have been set on another device.
  useEffect(() => {
    if (!isOpen) return undefined;
    const latest = getSavedMacroSettings();
    const profile = latest?.bodyProfile || {};
    setSaved(latest);
    setGender(profile.gender || 'male');
    setWeightKg(profile.weightKg || '');
    setHeightCm(profile.heightCm ?? '');
    setAge(profile.age ?? '');
    setActivityLevel(profile.activityLevel || 'moderate');
    setGoal(profile.goal || 'maintain');
    setMacroPreset(latest?.presetId || 'balanced');
    if (!user) return undefined;

    // The account knows better: the weight may have been measured since, or the
    // rest given in the workout planner. What was typed meanwhile stays.
    let current = true;
    const fill = (set, before, now) => now && set((shown) => (String(shown) === String(before) ? now : shown));
    api
      .get('/body')
      .then(({ data }) => {
        if (!current) return;
        fill(setGender, profile.gender || 'male', data.sex);
        fill(setWeightKg, profile.weightKg || '', data.weightKg);
        fill(setHeightCm, profile.heightCm ?? '', data.heightCm);
        fill(setAge, profile.age ?? '', data.age);
      })
      .catch((err) => console.error('Failed to load the body details', err));
    return () => {
      current = false;
    };
  }, [isOpen, user]);

  const ready = Number(age) > 0 && Number(heightCm) > 0 && Number(weightKg) > 0;
  const { bmr, tdee, budgetKcal } = calculateCalorieBudget({ gender, weightKg, heightCm, age, activityLevel, goal });
  const macroTargets = calculateMacroTargets(budgetKcal, macroPreset);

  const handleApply = async () => {
    try {
      if (user) {
        await api.put('/body', { sex: gender, age: Number(age), heightCm: Number(heightCm), weightKg: Number(weightKg), date: getFormattedDate() });
        await api.put('/auth/profile', { dailyCalorieGoal: budgetKcal });
      }
    } catch (err) {
      console.error('Failed to update calorie goal on backend', err);
      notifyError(err, t('toast.saveFailed'));
      return;
    }
    saveMacroSettings({
      presetId: macroPreset,
      bodyProfile: { gender, weightKg: Number(weightKg), heightCm: Number(heightCm), age: Number(age), activityLevel, goal },
    });
    if (user) notifyUpdated('Targets');
    else notifyGuestAction();
    onApplied?.({ budgetKcal, macroTargets, bmr, tdee });
    onClose();
  };

  const described = (group) => ({ id }) => ({
    value: id,
    label: t(`calculatorModal.${group}.${id}.0`),
    desc: t(`calculatorModal.${group}.${id}.1`),
  });
  // Keeps showing a split that was chosen before and is no longer offered.
  const splits = MACRO_SPLIT_PRESETS.filter((p, i) => i < 3 || p.id === macroPreset);

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={t('calculatorModal.title')} subtitle={t('calculatorModal.subtitle')} icon={Calculator} tone="coral" size="lg">
      <ModalForm onSubmit={handleApply}>
        <Choices
          label={t('calculatorModal.gender')}
          as="segment"
          value={gender}
          onChange={setGender}
          options={['male', 'female'].map((g) => ({ value: g, label: t(`calculatorModal.${g}`) }))}
        />

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <NumberField className="col-span-2 sm:col-span-1" label={t('calculatorModal.age')} unit={t('units.years')} min={1} max={120} step="1" inputMode="numeric" value={age} onChange={setAge} required data-autofocus={age ? undefined : ''} />
          <NumberField label={t('calculatorModal.height')} unit={t('units.cm')} min={1} max={260} value={heightCm} onChange={setHeightCm} required />
          <NumberField label={t('calculatorModal.weight')} unit={t('units.kg')} min={1} max={400} value={weightKg} onChange={setWeightKg} required />
        </div>

        <div className="grid sm:grid-cols-2 gap-5">
          <Choices label={t('calculatorModal.activityLevel')} as="cards" value={activityLevel} onChange={setActivityLevel} options={ACTIVITY_MULTIPLIERS.map(described('levels'))} />
          <Choices label={t('calculatorModal.goal')} as="cards" value={goal} onChange={setGoal} options={GOAL_OFFSETS.map(described('goals'))} />
        </div>

        <Choices
          label={t('calculatorModal.presets')}
          action={onOpenDocs && <LabelAction onClick={onOpenDocs}>{t('macroCard.scienceDocs')}</LabelAction>}
          as="cards"
          columns="sm:grid-cols-3"
          value={macroPreset}
          onChange={setMacroPreset}
          options={splits.map((p) => ({
            value: p.id,
            label: t(`calculatorModal.splits.${p.id}`),
            desc: [p.proteinPercent, p.carbsPercent, p.fatPercent].map((n) => percent(n)).join(' · '),
          }))}
        />

        {ready ? (
          <Summary
            tone="coral"
            label={t('calculatorModal.dailyBudget')}
            value={num(budgetKcal)}
            unit={t('units.kcal')}
            note={`${t('calculatorModal.bmr')}: ${num(bmr)} · ${t('calculatorModal.tdee')}: ${num(tdee)}`}
          >
            <div className="grid grid-cols-3 gap-2 mt-3">
              {['protein', 'carbs', 'fat'].map((m) => (
                <Macro key={m} label={t(`calories.${m}`)} grams={qty(macroTargets.targetGrams[m], 'g')} percent={percent(macroTargets.percentages[m])} />
              ))}
            </div>
          </Summary>
        ) : (
          <p className="p-4 rounded-[20px] bg-subtle text-sm text-secondary">{t('calculatorModal.needBody')}</p>
        )}

        <ModalFooter submitLabel={t('calculatorModal.applyTargets')} />
      </ModalForm>
    </Modal>
  );
};

export default CalorieCalculatorModal;
