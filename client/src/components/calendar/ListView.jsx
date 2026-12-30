import React, { useState } from 'react';
import { History } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { addDays, daysBetween, onDay } from '../../utils/calendar';
import { formatDay } from '../../utils/eventTime';
import { formatHijri, formatNumber } from '../../utils/hijri';
import { DayList } from './DayList';

// The days that hold something, one after another. In the current month it
// starts today; the days before are one tap away.
export const ListView = ({ from, to, today, occurrences, onOpen, onAdd, onDone }) => {
  const { t, language } = useLanguage();
  const [showEarlier, setShowEarlier] = useState(false);
  const startsToday = from < today && today <= to;
  const first = startsToday && !showEarlier ? today : from;
  const busy = (day) => onDay(occurrences, day).length > 0;
  const all = Array.from({ length: daysBetween(from, to) + 1 }, (_, i) => addDays(from, i));
  const days = all.filter((day) => day >= first && (day === today || busy(day)));
  const hasEarlier = startsToday && !showEarlier && all.some((day) => day < today && busy(day));

  return (
    <div className="flex flex-col gap-3">
      {hasEarlier && (
        <button type="button" onClick={() => setShowEarlier(true)} className="self-center h-11 px-4 rounded-full text-sm font-semibold text-accent hover:bg-subtle inline-flex items-center gap-2 cursor-pointer">
          <History className="w-4 h-4" aria-hidden="true" />
          {t('calendar.earlier')}
        </button>
      )}
      {!days.length && (
        <section className="bg-surface rounded-[24px] card-shadow p-4 sm:p-5">
          <p className="text-[15px] text-muted text-center py-6">{t('calendar.nothingPlanned')}</p>
        </section>
      )}
      {days.map((day) => (
        <section key={day} className="bg-surface rounded-[24px] card-shadow p-3 sm:p-4 grid grid-cols-[3.25rem_minmax(0,1fr)] sm:grid-cols-[5.5rem_minmax(0,1fr)] gap-3">
          <h2 className="flex flex-col items-center gap-0.5 pt-1">
            <span className={`text-[13px] font-semibold ${day === today ? 'text-accent' : 'text-muted'}`}>
              {day === today ? t('common.today') : formatDay(day, language, { weekday: 'short' })}
            </span>
            <span className={`w-11 h-11 rounded-2xl flex items-center justify-center text-xl font-extrabold ${day === today ? 'bg-accent text-[var(--color-on-accent)]' : 'text-primary'}`}>
              {formatNumber(Number(day.slice(8)), language)}
            </span>
            <span className="text-xs text-muted">{formatDay(day, language, { month: 'short' })}</span>
            <span className="sr-only">{formatHijri(day, language)}</span>
          </h2>
          <DayList occurrences={occurrences} date={day} onOpen={onOpen} onAdd={onAdd} onDone={onDone} />
        </section>
      ))}
      {days.length === 1 && days[0] === today && <p className="text-sm text-muted text-center py-2">{t('calendar.listEmpty')}</p>}
    </div>
  );
};

export default ListView;
