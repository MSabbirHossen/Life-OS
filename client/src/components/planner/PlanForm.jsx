import React, { useEffect, useState } from 'react';
import { Target } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useWeightUnit } from '../../hooks/useWeightUnit';
import { formatLongDate } from '../../utils/hijri';
import { camel, fill, whyNoMeals } from '../../utils/plannerView';
import { DietCaution } from '../diet/DietCaution';
import { Modal, ModalFooter, ModalForm } from '../Modal';
import { Choices, NumberField, Summary } from '../FormKit';

const GOALS = ['lose_fat', 'build_muscle', 'recomp', 'strength', 'fitness'];
const LEVELS = ['new', 'some', 'experienced'];
const FOCUS = ['chest', 'back', 'shoulders', 'arms', 'legs', 'glutes', 'abs'];
const PAIN = ['knees', 'lower back', 'shoulders', 'wrists'];
const PLACES = ['home', 'dumbbells', 'gym'];
const EXTRAS = ['bench', 'pull-up bar', 'band'];
const CARDIO = ['walking', 'running', 'cycling', 'swimming', 'indoor'];
const PACES = ['gentle', 'steady', 'faster'];
const WORK = ['sitting', 'mixed', 'physical'];
const CUISINES = ['bangladeshi', 'saudi', 'everyday', 'mixed'];
const EATS = ['all', 'fish', 'vegetarian', 'vegan'];
const LEAVE_OUT = ['milk', 'egg', 'fish', 'shellfish', 'nuts', 'wheat', 'soy', 'red meat'];
const STYLES = ['auto', 'balanced', 'mediterranean', 'dash', 'high_protein', 'lower_carb'];
const PATTERNS = ['regular', 'early', 'window'];
const CUISINE_OF = { bn: 'bangladeshi', ar: 'saudi' };
const WEIGHT_GOALS = ['lose_fat', 'build_muscle'];

const toggle = (list, value, most = Infinity) =>
  list.includes(value) ? list.filter((v) => v !== value) : [...list, value].slice(-most);

// The saved target weight only stays when it goes with the goal.
const fitting = (goal, target, weight) => {
  const fits = goal === 'lose_fat' ? Number(target) < Number(weight) : Number(target) > Number(weight);
  return target !== '' && WEIGHT_GOALS.includes(goal) && fits ? target : '';
};

// Short steps: goal and health, body, training, place, and for the meals the food and the times.
const Steps = ({ answers, active, meals, hadMeals, known, onSave }) => {
  const { t, language, num } = useLanguage();
  const units = useWeightUnit();
  const [at, setAt] = useState(0);
  // What was known on opening, in kg and cm, and as rounded for the screen.
  const [saved] = useState(() => ({
    weight: known.weightKg ?? answers?.weightKg ?? null,
    height: known.heightCm ?? answers?.heightCm ?? null,
    target: known.targetWeightKg ?? null,
  }));
  const [given] = useState(() => ({ weight: units.toShown(saved.weight), height: units.heightToShown(saved.height), target: units.toShown(saved.target) }));
  const [form, setForm] = useState(() => {
    const start = {
      goal: '', experience: '', focus: [], avoid: [], medical: null,
      days: [1, 3, 5], minutes: 45, place: '', extras: [], cardio: 'walking',
      pace: 'steady', work: '', cuisine: CUISINE_OF[language] ?? 'mixed', eats: 'all', leaveOut: [], pattern: 'regular', fastDays: [], ramadan: false,
      ...answers,
      style: answers?.style && !answers.autoStyle ? answers.style : 'auto',
      meals: meals ?? answers?.meals ?? true,
      sex: known.sex ?? answers?.sex ?? '', age: known.age ?? answers?.age ?? '',
      weight: given.weight, height: given.height,
    };
    return { ...start, target: fitting(start.goal, given.target, given.weight) };
  });
  const set = (key) => (value) => setForm((now) => ({ ...now, [key]: value }));
  const pickGoal = (goal) => setForm((now) => ({ ...now, goal, target: fitting(goal, now.target === '' ? given.target : now.target, now.weight) }));
  const hasTarget = WEIGHT_GOALS.includes(form.goal);
  const why = whyNoMeals(form);
  const withMeals = form.meals && !why;

  const steps = ['goal', 'body', 'training', 'place', ...(withMeals ? ['food', 'times'] : [])];
  const step = steps[at];
  const last = at === steps.length - 1;
  const complete = {
    goal: form.goal && form.medical !== null,
    body: form.sex && (!withMeals || form.work),
    training: form.experience && form.days.length >= 2 && form.days.length <= 6,
    place: form.place,
    food: true,
    times: true,
  }[step];

  const submit = async () => {
    if (!last) {
      setAt(at + 1);
      return;
    }
    const { weight, height, target, ...rest } = form;
    // What was left alone goes back unrounded, so it does not count as a new measurement.
    const exact = (shown, field, convert) => (shown === given[field] ? saved[field] : convert(shown));
    await onSave({
      ...rest,
      meals: withMeals,
      autoStyle: form.style === 'auto',
      age: Number(form.age),
      weightKg: exact(weight, 'weight', units.toKg),
      heightCm: exact(height, 'height', units.heightToCm),
      targetWeightKg: hasTarget ? exact(target, 'target', units.toKg) : null,
    });
  };

  const weekdays = [0, 1, 2, 3, 4, 5, 6].map((d) => ({ value: d, label: formatLongDate(`2026-01-0${4 + d}`, language, { weekday: 'short' }) })); // 4 January 2026 is a Sunday, day 0.
  const texts = (keys, group, desc) => keys.map((k) => ({ value: k, label: t(`${group}.${camel(k)}`), ...(desc ? { desc: t(`${desc}.${camel(k)}`) } : {}) }));
  const yesNo = [{ value: false, label: t('planner.form.no') }, { value: true, label: t('planner.form.yes') }];

  return (
    <ModalForm onSubmit={submit} key={step}>
      <p className="text-sm font-semibold text-muted" aria-live="polite">{fill(t('planner.form.step'), { n: num(at + 1), m: num(steps.length) })}</p>

      {step === 'goal' && (
        <>
          <Choices label={t('planner.form.goal')} as="cards" value={form.goal} onChange={pickGoal} options={texts(GOALS, 'planner.goals', 'planner.goalText')} />
          <Choices label={t('diet.form.medical')} as="segment" hint={t('diet.form.medicalHint')} value={form.medical} onChange={set('medical')} options={yesNo} />
          {form.medical ? (
            <Summary tone="coral" label={t('planner.form.noMeals')} note={`${t(hadMeals ? 'diet.stop.ends' : 'diet.stop.text')} ${t('planner.form.healthNote')}`} />
          ) : (
            <>
              <Choices
                label={t('planner.form.meals')} as="segment" hint={t('planner.form.mealsHint')} value={form.meals} onChange={set('meals')}
                options={[{ value: true, label: t('planner.form.mealsYes') }, { value: false, label: t('planner.form.mealsNo') }]}
              />
              {form.meals && <DietCaution />}
            </>
          )}
        </>
      )}

      {step === 'body' && (
        <>
          <Choices
            label={t('planner.form.sex')} as="segment" hint={t(withMeals ? 'planner.form.sexBoth' : 'planner.form.sexHint')} value={form.sex} onChange={set('sex')}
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
          {form.meals && ['young', 'old'].includes(why) && <Summary tone="coral" label={t('planner.form.noMeals')} note={t(`planner.form.${why}`)} />}
          {withMeals && hasTarget && <Choices label={t('diet.form.pace')} as="segment" hint={t(`diet.paceText.${form.pace}`)} value={form.pace} onChange={set('pace')} options={texts(PACES, 'diet.paces')} />}
          {withMeals && <Choices label={t('diet.form.work')} as="cards" value={form.work} onChange={set('work')} options={texts(WORK, 'diet.work')} />}
        </>
      )}

      {step === 'training' && (
        <>
          <Choices label={t('planner.form.experience')} as="cards" value={form.experience} onChange={set('experience')} options={texts(LEVELS, 'planner.levels')} />
          <Choices
            label={t('planner.form.days')} hint={t(withMeals ? 'planner.form.daysBoth' : 'planner.form.daysHint')} value={form.days}
            onChange={(v) => set('days')(toggle(form.days, v).sort())} options={weekdays}
          />
          <Choices
            label={t('planner.form.minutes')} as="segment" value={form.minutes} onChange={set('minutes')}
            options={[20, 30, 45, 60, 75].map((m) => ({ value: m, label: num(m) }))}
          />
          <Choices
            label={t('planner.form.focus')} optional hint={t('planner.form.focusHint')} value={form.focus}
            onChange={(v) => set('focus')(toggle(form.focus, v, 2))} options={texts(FOCUS, 'planner.areas')}
          />
        </>
      )}

      {step === 'place' && (
        <>
          <Choices label={t('planner.form.place')} as="cards" value={form.place} onChange={set('place')} options={texts(PLACES, 'planner.places')} />
          {form.place && form.place !== 'gym' && (
            <Choices label={t('planner.form.extras')} optional value={form.extras} onChange={(v) => set('extras')(toggle(form.extras, v))} options={texts(EXTRAS, 'planner.extras')} />
          )}
          <Choices label={t('planner.form.cardio')} value={form.cardio} onChange={set('cardio')} options={texts(CARDIO, 'planner.cardioTypes')} />
          <Choices label={t('planner.form.avoid')} optional hint={t('planner.form.avoidHint')} value={form.avoid} onChange={(v) => set('avoid')(toggle(form.avoid, v))} options={texts(PAIN, 'planner.areas')} />
        </>
      )}

      {step === 'food' && (
        <>
          <Choices label={t('diet.form.cuisine')} value={form.cuisine} onChange={set('cuisine')} options={texts(CUISINES, 'diet.cuisines')} />
          <Choices label={t('diet.form.eats')} value={form.eats} onChange={set('eats')} options={texts(EATS, 'diet.eats')} />
          <Choices label={t('diet.form.avoid')} optional hint={t('diet.form.avoidHint')} value={form.leaveOut} onChange={(v) => set('leaveOut')(toggle(form.leaveOut, v))} options={texts(LEAVE_OUT, 'diet.avoid')} />
          <Choices label={t('diet.form.style')} as="cards" value={form.style} onChange={set('style')} options={texts(STYLES, 'diet.styles', 'diet.styleText')} />
        </>
      )}

      {step === 'times' && (
        <>
          <Choices label={t('diet.form.pattern')} as="cards" value={form.pattern} onChange={set('pattern')} options={texts(PATTERNS, 'diet.patterns', 'diet.patternText')} />
          <Choices
            label={t('diet.form.fastDays')} optional hint={t('diet.form.fastHint')} value={form.fastDays}
            onChange={(v) => set('fastDays')(toggle(form.fastDays, v).sort())} options={weekdays}
          />
          <Choices label={t('diet.form.ramadan')} as="segment" value={form.ramadan} onChange={set('ramadan')} options={yesNo} />
        </>
      )}

      <ModalFooter
        disabled={!complete}
        submitLabel={!last ? t('planner.form.next') : active ? t('settings.saveChanges') : t('planner.make')}
        cancelLabel={at > 0 ? t('planner.form.back') : undefined}
        onCancel={at > 0 ? () => setAt(at - 1) : undefined}
      />
    </ModalForm>
  );
};

/**
 * The questions for the workouts and the meals, asked once.
 * `answers` are the ones given before, `active` says whether there is a plan now, `known` is the body as saved.
 */
export const PlanForm = ({ isOpen, onClose, active, ...rest }) => {
  const { t } = useLanguage();
  const [round, setRound] = useState(0);
  // Every opening starts at the first step.
  useEffect(() => {
    if (isOpen) setRound((n) => n + 1);
  }, [isOpen]);
  return (
    <Modal isOpen={isOpen} onClose={onClose} icon={Target} tone="coral" title={t(active ? 'planner.form.editTitle' : 'planner.form.newTitle')}>
      <Steps key={round} active={active} {...rest} />
    </Modal>
  );
};
