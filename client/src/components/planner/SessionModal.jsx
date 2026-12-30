import React, { useState } from 'react';
import { Check, Dumbbell } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useWeightUnit } from '../../hooks/useWeightUnit';
import { formatDuration } from '../../utils/hijri';
import { between, dayTypeKey, draftOf, fill, saveDraft, startResults } from '../../utils/plannerView';
import { DateInput } from '../DateInput';
import { ExerciseGuide } from '../ExerciseGuide';
import { ExerciseThumb } from '../ExerciseInfo';
import { Choices, NumberField } from '../FormKit';
import { NumberBox } from '../LocalInputs';
import { Modal, ModalFooter, ModalForm } from '../Modal';
import { useLineText } from './useLineText';

const EFFORTS = ['easy', 'right', 'hard'];

const Exercise = ({ line, value, onChange }) => {
  const { t, language, num, name } = useLanguage();
  const units = useWeightUnit();
  const { amount, hints } = useLineText();
  const [weight, setWeight] = useState(units.toShown(value.weightKg));
  const label = name(line.name);
  const strength = line.kind === 'strength';

  return (
    <section className={`rounded-lg border border-theme p-3 sm:p-4 flex flex-col gap-4 ${value.done ? '' : 'opacity-70'}`}>
      <div className="flex items-center gap-3">
        <ExerciseThumb photo={line.photo} size="md" />
        <div className="min-w-0 flex-1">
          <h3 className="text-[15px] font-bold text-primary leading-snug">{label}</h3>
          <p className="text-[13px] text-muted">{[amount(line), ...hints(line)].join(between(language))}</p>
        </div>
        <button
          type="button"
          aria-pressed={value.done}
          aria-label={fill(t('planner.log.didIt'), { x: label })}
          onClick={() => onChange({ ...value, done: !value.done })}
          className={`w-11 h-11 rounded-full shrink-0 flex items-center justify-center border-2 cursor-pointer transition-colors ${
            value.done ? 'bg-emerald-600 border-emerald-600 text-white' : 'border-theme-strong text-transparent hover:border-emerald-600'
          }`}
        >
          <Check className="w-5 h-5" strokeWidth={3} aria-hidden="true" />
        </button>
      </div>
      <ExerciseGuide id={line.id} name={label} />

      {value.done && !strength && (
        <NumberField label={t('planner.log.minutes')} stepBy={5} min={1} max={600} step="1" inputMode="numeric" required value={value.minutes} onChange={(minutes) => onChange({ ...value, minutes })} />
      )}

      {value.done && strength && (
        <>
          {line.weightKg > 0 && (
            <NumberField
              label={t('planner.log.weight')} unit={units.unit} stepBy={units.stepBy} max={units.toShown(500)} required value={weight}
              onChange={(shown) => {
                setWeight(shown);
                onChange({ ...value, weightKg: units.toKg(shown) });
              }}
            />
          )}
          <div role="group" aria-label={t(line.timed ? 'planner.log.secondsDone' : 'planner.log.repsDone')}>
            <span className="block text-sm font-semibold text-secondary mb-1.5">{t(line.timed ? 'planner.log.secondsDone' : 'planner.log.repsDone')}</span>
            <div className="grid grid-cols-5 gap-2">
              {value.reps.map((reps, i) => (
                <NumberBox
                  key={i}
                  aria-label={fill(t('planner.log.setN'), { n: num(i + 1) })}
                  min={0} max={600} step="1" inputMode="numeric"
                  value={reps}
                  onChange={(n) => onChange({ ...value, reps: value.reps.map((r, j) => (j === i ? n : r)) })}
                  className="input-base text-center !px-1 font-bold"
                />
              ))}
            </div>
          </div>
          <Choices
            label={t('planner.log.effort')} as="segment" value={value.effort} onChange={(effort) => onChange({ ...value, effort })}
            options={EFFORTS.map((e) => ({ value: e, label: t(`planner.log.${e}`) }))}
          />
        </>
      )}
    </section>
  );
};

const SessionForm = ({ week, day, today, onSave }) => {
  const { t } = useLanguage();
  const key = `${week._id}:${day.date}`;
  const [results, setResults] = useState(() => {
    const start = startResults(day);
    const draft = day.status === 'done' ? null : draftOf(key);
    // An exercise may have been changed since the draft was kept.
    return draft && Object.keys(draft).join() === Object.keys(start).join() ? draft : start;
  });
  const [doneOn, setDoneOn] = useState(day.doneOn ?? (today > week.endDate ? week.endDate : today));
  const change = (slot, value) => {
    const next = { ...results, [slot]: value };
    setResults(next);
    if (day.status !== 'done') saveDraft(key, next);
  };
  const canPickDate = week.startDate < today;

  return (
    <ModalForm
      onSubmit={async () => {
        if (await onSave(day, { status: 'done', results, doneOn })) saveDraft(key, null);
      }}
    >
      <p className="text-sm text-secondary">{t('planner.day.warmUp')}</p>
      {day.exercises.map((line) => (
        <Exercise key={line.slot} line={line} value={results[line.slot]} onChange={(value) => change(line.slot, value)} />
      ))}
      {canPickDate && <DateInput label={t('planner.log.date')} value={doneOn} onChange={setDoneOn} min={week.startDate} max={today} required quickToday={false} />}
      <ModalFooter submitLabel={t(day.status === 'done' ? 'common.save' : 'planner.log.save')} disabled={!Object.values(results).some((r) => r.done)} />
    </ModalForm>
  );
};

/** Where a workout is written down, set by set. */
export const SessionModal = ({ week, day, today, onClose, onSave }) => {
  const { t, language } = useLanguage();
  return (
    <Modal
      isOpen={Boolean(day)}
      onClose={() => {
        saveDraft('', null);
        onClose();
      }}
      icon={Dumbbell}
      tone="coral"
      title={day ? `${t(`planner.types.${dayTypeKey(day.type)}`)}${between(language)}${formatDuration(day.minutes, language)}` : ''}
      subtitle={t('planner.log.text')}
    >
      {day && <SessionForm key={`${week._id}:${day.date}`} week={week} day={day} today={today} onSave={onSave} />}
    </Modal>
  );
};
