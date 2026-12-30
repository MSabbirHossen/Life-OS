import React, { useEffect, useState } from 'react';
import { Target } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useWeightUnit } from '../../hooks/useWeightUnit';
import { formatLongDate } from '../../utils/hijri';
import { camel, fill } from '../../utils/plannerView';
import { Modal, ModalFooter, ModalForm } from '../Modal';
import { Choices, NumberField, Summary } from '../FormKit';

const GOALS = ['lose_fat', 'build_muscle', 'recomp', 'strength', 'fitness'];
const LEVELS = ['new', 'some', 'experienced'];
const FOCUS = ['chest', 'back', 'shoulders', 'arms', 'legs', 'glutes', 'abs'];
const PAIN = ['knees', 'lower back', 'shoulders', 'wrists'];
const PLACES = ['home', 'dumbbells', 'gym'];
const EXTRAS = ['bench', 'pull-up bar', 'band'];
const CARDIO = ['walking', 'running', 'cycling', 'swimming', 'indoor'];
const STEPS = 3;

const toggle = (list, value, most = Infinity) =>
  list.includes(value) ? list.filter((v) => v !== value) : [...list, value].slice(-most);

// Three short steps: the goal, the body, the training.
const Steps = ({ profile, known, onSave }) => {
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
    const { weight, height, target } = given;
    if (profile) {
      return { ...profile, weight, height, target };
    }
    return {
      goal: '', experience: '', focus: [],
      sex: known.sex ?? '', age: known.age ?? '',
      weight, height, target,
      avoid: [], healthCondition: null,
      days: [1, 3, 5], minutes: 45, place: '', extras: [], cardio: 'walking',
    };
  });
  const set = (key) => (value) => setForm((now) => ({ ...now, [key]: value }));
  const hasTarget = ['lose_fat', 'build_muscle'].includes(form.goal);

  const complete = [
    form.goal && form.experience,
    form.sex && form.healthCondition !== null,
    form.place && form.days.length >= 2 && form.days.length <= 6,
  ][step - 1];

  const submit = async () => {
    if (step === 1 && !profile && ['', given.target].includes(form.target)) {
      // The target from the settings, when it goes with this goal.
      const fits = form.goal === 'lose_fat' ? given.target < given.weight : given.target > given.weight;
      set('target')(fits ? given.target : '');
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
      age: Number(form.age),
      weightKg: exact(weight, 'weight', units.toKg),
      heightCm: exact(height, 'height', units.heightToCm),
      targetWeightKg: hasTarget ? exact(target, 'target', units.toKg) : null,
    });
  };

  return (
    <ModalForm onSubmit={submit} key={step}>
      <p className="text-sm font-semibold text-muted" aria-live="polite">{fill(t('planner.form.step'), { n: num(step), m: num(STEPS) })}</p>

      {step === 1 && (
        <>
          <Choices
            label={t('planner.form.goal')} as="cards" value={form.goal} onChange={set('goal')}
            options={GOALS.map((g) => ({ value: g, label: t(`planner.goals.${g}`), desc: t(`planner.goalText.${g}`) }))}
          />
          <Choices
            label={t('planner.form.experience')} as="cards" value={form.experience} onChange={set('experience')}
            options={LEVELS.map((l) => ({ value: l, label: t(`planner.levels.${l}`) }))}
          />
          <Choices
            label={t('planner.form.focus')} optional hint={t('planner.form.focusHint')} value={form.focus}
            onChange={(v) => set('focus')(toggle(form.focus, v, 2))}
            options={FOCUS.map((f) => ({ value: f, label: t(`planner.areas.${f}`) }))}
          />
        </>
      )}

      {step === 2 && (
        <>
          <Choices
            label={t('planner.form.sex')} as="segment" hint={t('planner.form.sexHint')} value={form.sex} onChange={set('sex')}
            options={['male', 'female'].map((s) => ({ value: s, label: t(`planner.form.${s}`) }))}
          />
          <div className="grid grid-cols-2 gap-3">
            <NumberField label={t('planner.form.age')} unit={t('units.years')} required min={16} max={100} step="1" inputMode="numeric" value={form.age} onChange={set('age')} />
            <NumberField label={t('fitness.height')} unit={units.heightUnit} required min={units.heightToShown(120)} max={units.heightToShown(230)} value={form.height} onChange={set('height')} />
            <NumberField label={t('fitness.weight')} unit={units.unit} required min={units.toShown(30)} max={units.toShown(300)} value={form.weight} onChange={set('weight')} />
            {hasTarget && (
              <NumberField label={t('planner.form.target')} optional unit={units.unit} min={units.toShown(30)} max={units.toShown(300)} value={form.target} onChange={set('target')} />
            )}
          </div>
          <Choices
            label={t('planner.form.avoid')} optional hint={t('planner.form.avoidHint')} value={form.avoid}
            onChange={(v) => set('avoid')(toggle(form.avoid, v))}
            options={PAIN.map((p) => ({ value: p, label: t(`planner.areas.${camel(p)}`) }))}
          />
          <Choices
            label={t('planner.form.health')} as="segment" value={form.healthCondition} onChange={set('healthCondition')}
            options={[{ value: false, label: t('planner.form.no') }, { value: true, label: t('planner.form.yes') }]}
          />
          {form.healthCondition && <Summary tone="coral" label={t('planner.form.healthNote')} />}
        </>
      )}

      {step === 3 && (
        <>
          <Choices
            label={t('planner.form.days')} hint={t('planner.form.daysHint')} value={form.days}
            onChange={(v) => set('days')(toggle(form.days, v).sort())}
            // 4 January 2026 is a Sunday, day 0.
            options={[0, 1, 2, 3, 4, 5, 6].map((d) => ({ value: d, label: formatLongDate(`2026-01-0${4 + d}`, language, { weekday: 'short' }) }))}
          />
          <Choices
            label={t('planner.form.minutes')} as="segment" value={form.minutes} onChange={set('minutes')}
            options={[20, 30, 45, 60, 75].map((m) => ({ value: m, label: num(m) }))}
          />
          <Choices
            label={t('planner.form.place')} as="cards" value={form.place} onChange={set('place')}
            options={PLACES.map((p) => ({ value: p, label: t(`planner.places.${p}`) }))}
          />
          {form.place && form.place !== 'gym' && (
            <Choices
              label={t('planner.form.extras')} optional value={form.extras} onChange={(v) => set('extras')(toggle(form.extras, v))}
              options={EXTRAS.map((x) => ({ value: x, label: t(`planner.extras.${camel(x)}`) }))}
            />
          )}
          <Choices
            label={t('planner.form.cardio')} value={form.cardio} onChange={set('cardio')}
            options={CARDIO.map((c) => ({ value: c, label: t(`planner.cardioTypes.${c}`) }))}
          />
        </>
      )}

      <ModalFooter
        disabled={!complete}
        submitLabel={step < STEPS ? t('planner.form.next') : profile ? t('settings.saveChanges') : t('planner.make')}
        cancelLabel={step > 1 ? t('planner.form.back') : undefined}
        onCancel={step > 1 ? () => setStep(step - 1) : undefined}
      />
    </ModalForm>
  );
};

/** `profile` is there when the settings of a plan are changed; `known` is the body as saved before. */
export const PlanForm = ({ isOpen, onClose, profile, known, onSave }) => {
  const { t } = useLanguage();
  const [round, setRound] = useState(0);
  // Every opening starts at the first step.
  useEffect(() => {
    if (isOpen) setRound((n) => n + 1);
  }, [isOpen]);
  return (
    <Modal isOpen={isOpen} onClose={onClose} icon={Target} tone="coral" title={t(profile ? 'planner.form.editTitle' : 'planner.form.newTitle')}>
      <Steps key={round} profile={profile} known={known} onSave={onSave} />
    </Modal>
  );
};
