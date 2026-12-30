import React from 'react';
import { ArrowLeftRight } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { exerciseWords } from '../../i18n/names';
import { between, fill } from '../../utils/plannerView';
import { Button } from '../Button';
import { ExerciseGuide } from '../ExerciseGuide';
import { ExerciseThumb } from '../ExerciseInfo';
import { useLineText } from './useLineText';

/** The exercises of one day of the plan. */
export const DayWorkout = ({ day, canChange, canSwap, onStart, onStatus, onSwap }) => {
  const { t, language, num, name } = useLanguage();
  const { amount, hints, did } = useLineText();
  const done = day.status === 'done';
  const left = day.exercises.find((x) => x.kind === 'strength')?.left;
  return (
    <>
      <ul className="m-0 p-0 list-none flex flex-col gap-1">
        {day.exercises.map((line) => (
          <li key={line.slot} className="py-2">
            <div className="flex items-center gap-3">
              <ExerciseThumb photo={line.photo} size="md" />
              <div className="flex-1 min-w-0">
                <h4 className="text-[15px] font-bold text-primary leading-snug">{name(line.name)}</h4>
                <p className="text-sm font-semibold text-secondary">{amount(line)}</p>
                <p className="text-[13px] text-muted">
                  {done ? fill(t('planner.day.did'), { x: did(line) }) : [...hints(line), exerciseWords(language, line.muscles)].join(between(language))}
                </p>
              </div>
              {canSwap && day.status === 'planned' && line.swaps?.length > 0 && (
                <button type="button" onClick={() => onSwap(line)} className="icon-btn" title={fill(t('planner.day.swap'), { x: name(line.name) })} aria-label={fill(t('planner.day.swap'), { x: name(line.name) })}>
                  <ArrowLeftRight className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
            </div>
            <ExerciseGuide key={line.id} id={line.id} name={name(line.name)} />
          </li>
        ))}
      </ul>
      {!done && left && (
        <div className="text-[13px] text-muted flex flex-col gap-1">
          <p>{t('planner.day.warmUp')}</p>
          <p>{fill(t('planner.day.left'), { n: num(left) })}</p>
          {day.exercises.some((x) => x.guess) && <p>{t('planner.day.guess')}</p>}
        </div>
      )}
      {canChange && (
        <div className="flex flex-wrap gap-2">
          {day.status !== 'skipped' && (
            <Button variant={done ? 'secondary' : 'primary'} onClick={onStart}>{t(done ? 'planner.day.edit' : 'planner.today.start')}</Button>
          )}
          {day.status === 'planned' && <Button variant="ghost" onClick={() => onStatus('skipped')}>{t('planner.day.skip')}</Button>}
          {day.status !== 'planned' && <Button variant="ghost" onClick={() => onStatus('planned')}>{t('planner.day.undo')}</Button>}
        </div>
      )}
    </>
  );
};
