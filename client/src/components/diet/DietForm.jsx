import React, { useEffect, useState } from 'react';
import { Salad } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useWeightUnit } from '../../hooks/useWeightUnit';
import { formatLongDate } from '../../utils/hijri';
import { camel, fill } from '../../utils/plannerView';
import { Choices, NumberField, Summary } from '../FormKit';
import { Modal, ModalFooter, ModalForm } from '../Modal';
import { DietCaution } from './DietCaution';

const GOALS = ['lose_fat', 'maintain', 'build_muscle'];
const PACES = ['gentle', 'steady', 'faster'];
const WORK = ['sitting', 'mixed', 'physical'];
const CUISINES = ['bangladeshi', 'saudi', 'everyday', 'mixed'];
const EATS = ['all', 'fish', 'vegetarian', 'vegan'];
const LEAVE_OUT = ['milk', 'egg', 'fish', 'shellfish', 'nuts', 'wheat', 'soy', 'red meat'];
const STYLES = ['auto', 'balanced', 'mediterranean', 'dash', 'high_protein', 'lower_carb'];
const PATTERNS = ['regular', 'early', 'window'];
const STEPS = 4;
const CUISINE_OF = { bn: 'bangladeshi', ar: 'saudi' };

const toggle = (list, value) => (list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);

// Four short steps: health, the goal and body, the food, the days.
const Steps = ({ profile, known, workoutPlan, onSave }) => {
  const { t, language, num } = useLanguage();
  const units = useWeightUnit();
  const [step, setStep] = useState(1);
  // What was known on opening, in kg and cm, and as rounded for the screen.
  const [saved] = useState(() => {
    const { weightKg, heightCm, targetWeightKg } = profile ?? known;
    return { weight: weightKg ?? null, height: heightCm ?? null, target: targetWeightKg ?? null };
  });
  const [given] = useState(() => ({ weight: units.toShown(saved.weight), height: units.heightToShown(saved.height), target: units.toShown(saved.target) }));
  const [form, setForm] = useState(() => {
    if (profile) return { ...profile, ...given, style: profile.autoStyle ? 'auto' : profile.style };
    return {
      goal: '', pace: 'steady', sex: known.sex ?? '', age: known.age ?? '', ...given, work: '',
      cuisine: CUISINE_OF[language] ?? 'mixed', eats: 'all', avoid: [], style: 'auto',
      trainDays: workoutPlan?.trainDays ?? [], pattern: 'regular', fastDays: [], ramadan: false,
      medical: workoutPlan?.medical ?? null,
    };
  });
  const set = (key) => (value) => setForm((now) => ({ ...now, [key]: value }));
  const hasTarget = ['lose_fat', 'build_muscle'].includes(form.goal);
  const stops = form.medical === true;

  const complete = [form.medical === false || (stops && profile), form.goal && form.sex && form.work, true, true][step - 1];

  const submit = async () => {
    if (stops) {
      await onSave({ medical: true });
      return;
    }
    if (step < STEPS) {
      setStep(step + 1);
      return;
    }
    const { weight, height, target, ...rest } = form;
    // What was left alone goes back unrounded, so it does not count as a new measurement.
    const exact = (shown, field, convert) => (shown === given[field] ? saved[field] : convert(shown));
    await onSave({
      ...rest,
      autoStyle: form.style === 'auto',
      age: Number(form.age),
      weightKg: exact(weight, 'weight', units.toKg),
      heightCm: exact(height, 'height', units.heightToCm),
      targetWeightKg: hasTarget ? exact(target, 'target', units.toKg) : null,
    });
  };

  // The target from the settings only stays when it goes with this goal.
  const pickGoal = (goal) =>
    setForm((now) => {
      const fits = goal === 'lose_fat' ? Number(now.target) < Number(now.weight) : Number(now.target) > Number(now.weight);
      return { ...now, goal, target: goal === 'maintain' || (now.target && !fits) ? '' : now.target };
    });

  const weekdays = [0, 1, 2, 3, 4, 5, 6].map((d) => ({ value: d, label: formatLongDate(`2026-01-0${4 + d}`, language, { weekday: 'short' }) })); // 4 January 2026 is a Sunday, day 0.
  const texts = (keys, group, desc) => keys.map((k) => ({ value: k, label: t(`diet.${group}.${camel(k)}`), ...(desc ? { desc: t(`diet.${desc}.${camel(k)}`) } : {}) }));

  return (
    <ModalForm onSubmit={submit} key={step}>
      <p className="text-sm font-semibold text-muted" aria-live="polite">{fill(t('planner.form.step'), { n: num(step), m: num(STEPS) })}</p>

      {step === 1 && (
        <>
          <DietCaution />
          <Choices
            label={t('diet.form.medical')} as="segment" hint={t('diet.form.medicalHint')} value={form.medical} onChange={set('medical')}
            options={[{ value: false, label: t('diet.form.medicalNo') }, { value: true, label: t('diet.form.medicalYes') }]}
          />
          {stops && <Summary tone="coral" label={t('diet.stop.title')} note={t(profile ? 'diet.stop.ends' : 'diet.stop.text')} />}
        </>
      )}

      {step === 2 && (
        <>
          <Choices label={t('planner.form.goal')} as="cards" value={form.goal} onChange={pickGoal} options={texts(GOALS, 'goals', 'goalText')} />
          {hasTarget && <Choices label={t('diet.form.pace')} as="segment" hint={t(`diet.paceText.${form.pace}`)} value={form.pace} onChange={set('pace')} options={texts(PACES, 'paces')} />}
          <Choices
            label={t('planner.form.sex')} as="segment" hint={t('diet.form.sexHint')} value={form.sex} onChange={set('sex')}
            options={['male', 'female'].map((s) => ({ value: s, label: t(`planner.form.${s}`) }))}
          />
          <div className="grid grid-cols-2 gap-3">
            <NumberField label={t('planner.form.age')} unit={t('units.years')} required min={18} max={100} step="1" inputMode="numeric" value={form.age} onChange={set('age')} />
            <NumberField label={t('fitness.height')} unit={units.heightUnit} required min={units.heightToShown(120)} max={units.heightToShown(230)} value={form.height} onChange={set('height')} />
            <NumberField label={t('fitness.weight')} unit={units.unit} required min={units.toShown(30)} max={units.toShown(300)} value={form.weight} onChange={set('weight')} />
            {hasTarget && <NumberField label={t('planner.form.target')} optional unit={units.unit} min={units.toShown(30)} max={units.toShown(300)} value={form.target} onChange={set('target')} />}
          </div>
          <Choices label={t('diet.form.work')} as="cards" value={form.work} onChange={set('work')} options={texts(WORK, 'work')} />
        </>
      )}

      {step === 3 && (
        <>
          <Choices label={t('diet.form.cuisine')} value={form.cuisine} onChange={set('cuisine')} options={texts(CUISINES, 'cuisines')} />
          <Choices label={t('diet.form.eats')} value={form.eats} onChange={set('eats')} options={texts(EATS, 'eats')} />
          <Choices label={t('diet.form.avoid')} optional hint={t('diet.form.avoidHint')} value={form.avoid} onChange={(v) => set('avoid')(toggle(form.avoid, v))} options={texts(LEAVE_OUT, 'avoid')} />
          <Choices label={t('diet.form.style')} as="cards" value={form.style} onChange={set('style')} options={texts(STYLES, 'styles', 'styleText')} />
        </>
      )}

      {step === 4 && (
        <>
          <Choices
            label={t('diet.form.trainDays')} optional hint={t(workoutPlan ? 'diet.form.trainFromPlan' : 'diet.form.trainHint')} value={form.trainDays}
            onChange={(v) => set('trainDays')(toggle(form.trainDays, v).sort())} options={weekdays}
          />
          <Choices label={t('diet.form.pattern')} as="cards" value={form.pattern} onChange={set('pattern')} options={texts(PATTERNS, 'patterns', 'patternText')} />
          <Choices
            label={t('diet.form.fastDays')} optional hint={t('diet.form.fastHint')} value={form.fastDays}
            onChange={(v) => set('fastDays')(toggle(form.fastDays, v).sort())} options={weekdays}
          />
          <Choices
            label={t('diet.form.ramadan')} as="segment" value={form.ramadan} onChange={set('ramadan')}
            options={[{ value: true, label: t('planner.form.yes') }, { value: false, label: t('planner.form.no') }]}
          />
        </>
      )}

      <ModalFooter
        disabled={!complete}
        submitLabel={stops && profile ? t('planner.end') : step < STEPS ? t('planner.form.next') : profile ? t('settings.saveChanges') : t('planner.make')}
        cancelLabel={step > 1 ? t('planner.form.back') : undefined}
        onCancel={step > 1 ? () => setStep(step - 1) : undefined}
      />
    </ModalForm>
  );
};

/** `profile` is there when the settings of a plan are changed; `known` is the body as saved before. */
export const DietForm = ({ isOpen, onClose, profile, known, workoutPlan, onSave }) => {
  const { t } = useLanguage();
  const [round, setRound] = useState(0);
  // Every opening starts at the first step.
  useEffect(() => {
    if (isOpen) setRound((n) => n + 1);
  }, [isOpen]);
  return (
    <Modal isOpen={isOpen} onClose={onClose} icon={Salad} tone="teal" title={t(profile ? 'planner.form.editTitle' : 'planner.form.newTitle')}>
      <Steps key={round} profile={profile} known={known} workoutPlan={workoutPlan} onSave={onSave} />
    </Modal>
  );
};
