import React from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { formatLongDate, formatNumber } from '../../utils/hijri';

const R = 17;
const LENGTH = 2 * Math.PI * R;

// The week as seven rings. Tapping one opens that day.
export const HabitWeek = ({ days, selected, onSelect }) => {
  const { t, language } = useLanguage();
  const num = (n) => formatNumber(n, language);

  return (
    <div role="group" aria-label={t('habits.weekOf')} className="grid grid-cols-7 gap-1 -mx-1">
      {days.map(({ date, done, total, isFuture }) => {
        const on = date === selected;
        const label = t('habits.dayProgress')
          .replace('{day}', formatLongDate(date, language, { weekday: 'long', day: 'numeric', month: 'long' }))
          .replace('{a}', num(done))
          .replace('{b}', num(total));
        return (
          <button
            key={date}
            type="button"
            disabled={isFuture}
            aria-pressed={on}
            aria-label={label}
            title={label}
            onClick={() => onSelect(date)}
            className="min-w-0 py-1 flex flex-col items-center gap-1 rounded-2xl cursor-pointer transition-colors hover:bg-black/5 dark:hover:bg-white/10 disabled:cursor-default disabled:hover:bg-transparent disabled:opacity-50"
          >
            <span className="text-xs font-semibold opacity-75" aria-hidden="true">
              {formatLongDate(date, language, { weekday: 'narrow' })}
            </span>
            <span
              className={`relative w-10 h-10 max-w-full rounded-full flex items-center justify-center text-sm font-bold ${on ? 'bg-accent text-[var(--color-on-accent)]' : ''}`}
              aria-hidden="true"
            >
              <svg viewBox="0 0 40 40" className="absolute inset-0 w-full h-full -rotate-90">
                {!on && <circle cx="20" cy="20" r={R} fill="none" stroke="currentColor" strokeWidth="3" opacity="0.16" />}
                {done > 0 && (
                  <circle
                    cx="20"
                    cy="20"
                    r={R}
                    fill="none"
                    stroke={on ? 'currentColor' : 'var(--color-accent)'}
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeDasharray={`${LENGTH * Math.min(1, done / Math.max(1, total))} ${LENGTH}`}
                    className="transition-[stroke-dasharray] duration-500"
                  />
                )}
              </svg>
              {num(Number(date.slice(8)))}
            </span>
          </button>
        );
      })}
    </div>
  );
};

export default HabitWeek;
