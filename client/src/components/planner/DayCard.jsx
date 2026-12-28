import React from 'react';
import { ArrowLeftRight, Check, ChevronDown } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { exerciseWords } from '../../i18n/names';
import { formatDuration, formatLongDate } from '../../utils/hijri';
import { between, dayTypeKey, fill } from '../../utils/plannerView';
import { Badge } from '../Badge';
import { Button } from '../Button';
import { ExerciseGuide } from '../ExerciseGuide';
import { ExerciseThumb } from '../ExerciseInfo';
import { useLineText } from './useLineText';

/** One day of the plan: closed it says what kind of day it is, open every exercise. */
export const DayCard = ({ day, today, open, onToggle, canChange, canSwap, onStart, onStatus, onSwap }) => {
  const { t, language, num, name } = useLanguage();
  const { amount, hints, did } = useLineText();
  const done = day.status === 'done';
  const missed = day.status === 'planned' && day.date < today;
  const left = day.exercises.find((x) => x.kind === 'strength')?.left;

  return (
    <li className="bg-surface card-shadow rounded-[24px]">
      <button type="button" aria-expanded={open} onClick={onToggle} className="w-full flex items-center gap-3 p-3.5 sm:p-4 text-start cursor-pointer rounded-[24px]">
        <span className={`w-12 h-12 rounded-2xl shrink-0 flex flex-col items-center justify-center ${done ? 'bg-[#0F7A6B] text-white' : 'bg-[var(--tone-coral-bg)] text-[var(--tone-coral-fg)]'}`} aria-hidden="true">
          {done ? <Check className="w-6 h-6" strokeWidth={3} /> : <span className="font-heading text-lg font-extrabold leading-none">{num(Number(day.date.slice(8)))}</span>}
        </span>
        <span className="flex-1 min-w-0">
          <span className="block text-[15px] font-bold text-primary leading-snug">{t(`planner.types.${dayTypeKey(day.type)}`)}</span>
          <span className="block text-[13px] text-muted">
            {formatLongDate(day.date, language, { weekday: 'long', day: 'numeric', month: 'short' })}
            {between(language)}
            {formatDuration(day.minutes, language)}
          </span>
        </span>
        {day.date === today && day.status === 'planned' && <Badge variant="primary" size="sm">{t('common.today')}</Badge>}
        {(done || missed || day.status === 'skipped') && (
          <Badge variant={done ? 'teal' : 'neutral'} size="sm">{t(`planner.day.${done ? 'done' : missed ? 'missed' : 'skipped'}`)}</Badge>
        )}
        <ChevronDown className={`w-5 h-5 shrink-0 text-muted transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>

      {open && (
        <div className="px-3.5 sm:px-4 pb-4 flex flex-col gap-4">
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
        </div>
      )}
    </li>
  );
};
