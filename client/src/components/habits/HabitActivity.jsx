import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { formatLongDate, formatNumber } from '../../utils/hijri';
import { getFormattedDate } from '../../utils/dateHelpers';
import { Tile, Meta } from '../Bento';
import { Choices } from '../FormKit';

const LEVELS = [
  'bg-subtle',
  'bg-emerald-200 dark:bg-emerald-900',
  'bg-emerald-400 dark:bg-emerald-700',
  'bg-emerald-600 dark:bg-emerald-500',
  'bg-emerald-800 dark:bg-emerald-300',
];

// Whole weeks, Sunday first, that cover the chosen period.
const buildWeeks = (period, heatmap) => {
  const counts = new Map(heatmap.map((d) => [d.date, d.count || 0]));
  const now = new Date();
  const today = getFormattedDate(now);
  const year = Number(period);

  let start;
  let total;
  if (year) {
    start = new Date(year, 0, 1 - new Date(year, 0, 1).getDay());
    total = Math.ceil((Math.round((new Date(year, 11, 31) - start) / 86400000) + 1) / 7);
  } else {
    total = period === 'lifetime' ? 104 : 53;
    start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay() - (total - 1) * 7);
  }

  let labelled = -4;
  return Array.from({ length: total }, (_, w) => {
    let month = null;
    const days = Array.from({ length: 7 }, (_, d) => {
      const day = new Date(start.getFullYear(), start.getMonth(), start.getDate() + w * 7 + d);
      const date = getFormattedDate(day);
      const isFuture = date > today;
      if (!isFuture && ((w === 0 && d === 0) || (day.getDate() === 1 && w - labelled >= 3))) {
        month = date;
        labelled = w;
      }
      return { date, isFuture, count: counts.get(date) || 0 };
    });
    return { month, days };
  });
};

// Every day of the period as a square: darker means more habits done.
export const HabitActivity = ({ heatmap, period, onPeriod, years, longestRun }) => {
  const { t, language } = useLanguage();
  const num = (n) => formatNumber(n, language);
  const [picked, setPicked] = useState(null);
  const weeks = useMemo(() => buildWeeks(period, heatmap), [period, heatmap]);

  const summary = t('habits.activitySummary')
    .replace('{a}', num(heatmap.filter((d) => d.count > 0).length))
    .replace('{n}', num(heatmap.reduce((sum, d) => sum + (d.count || 0), 0)))
    .replace('{s}', num(longestRun));

  // The newest weeks are at the end, so start there.
  const scroller = useRef(null);
  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, [period, weeks.length]);

  const dayText = (day) =>
    t('habits.activityDay')
      .replace('{day}', formatLongDate(day.date, language, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }))
      .replace('{n}', num(day.count));

  return (
    <Tile title={t('habits.activity')}>
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <Meta className="text-muted">{summary}</Meta>
        <Choices
          as="strip"
          className="lg:max-w-[50%]"
          value={period}
          onChange={(value) => {
            setPicked(null);
            onPeriod(value);
          }}
          options={[
            { value: 'past_year', label: t('habits.lastYear') },
            ...years.map((y) => ({ value: String(y), label: Number(y).toLocaleString(language, { useGrouping: false }) })),
            { value: 'lifetime', label: t('habits.allTime') },
          ]}
        />
      </div>

      <div ref={scroller} dir="ltr" className="overflow-x-auto touch-scroll-x custom-scrollbar p-0.5 pb-2" onMouseLeave={() => setPicked(null)}>
        <div className="flex gap-1 min-w-fit" role="img" aria-label={summary}>
          {weeks.map(({ month, days }) => (
            <div key={days[0].date} className="flex-1 min-w-3.5 max-w-5 flex flex-col gap-1">
              <span className="h-4 w-0 whitespace-nowrap text-xs font-semibold text-muted">
                {month && formatLongDate(month, language, { month: 'short' })}
              </span>
              {days.map((day) => (
                <span
                  key={day.date}
                  onMouseEnter={day.isFuture ? undefined : () => setPicked(day)}
                  onClick={day.isFuture ? undefined : () => setPicked(day)}
                  className={`w-full aspect-square rounded-[4px] ${day.isFuture ? 'opacity-0' : LEVELS[Math.min(4, day.count)]} ${
                    picked?.date === day.date ? 'ring-2 ring-[var(--color-accent)]' : ''
                  }`}
                />
              ))}
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-[13px] text-muted">
        <span className={picked ? 'font-semibold text-primary' : ''}>{picked ? dayText(picked) : t('habits.activityHint')}</span>
        <span className="flex items-center gap-1.5" aria-hidden="true">
          {t('habits.less')}
          {LEVELS.map((level) => (
            <span key={level} className={`w-3 h-3 rounded-[3px] ${level}`} />
          ))}
          {t('habits.moreDone')}
        </span>
      </div>
    </Tile>
  );
};

export default HabitActivity;
