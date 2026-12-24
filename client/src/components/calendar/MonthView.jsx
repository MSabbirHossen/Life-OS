import React from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { monthGrid, onDay } from '../../utils/calendar';
import { formatDay } from '../../utils/eventTime';
import { formatHijri, formatNumber, hijriDay } from '../../utils/hijri';
import { timeLabel } from './DayList';
import { colorOf } from './eventStyles';

const SHOWN = 3;

// A month of weeks. Phones show a dot per event; wider screens show titles.
// Picking a day shows its events in the list beside or below.
export const MonthView = ({ date, today, occurrences, onSelect, onOpen }) => {
  const { t, language } = useLanguage();
  const days = monthGrid(date);
  const month = date.slice(0, 7);

  return (
    <div>
      <div className="grid grid-cols-7 mb-1.5" aria-hidden="true">
        {days.slice(0, 7).map((d) => (
          <span key={d} className="text-center text-[13px] font-semibold text-muted truncate">
            {formatDay(d, language, { weekday: 'short' })}
          </span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-px rounded-2xl overflow-hidden bg-[var(--color-border)] border border-theme">
        {days.map((day) => {
          const list = onDay(occurrences, day);
          const isSelected = day === date;
          const inMonth = day.startsWith(month);
          const hijri = hijriDay(day, language);
          return (
            <div
              key={day}
              className={`relative min-w-0 min-h-[68px] sm:min-h-[112px] p-1 flex flex-col items-center sm:items-stretch gap-1 ${
                isSelected ? 'bg-[var(--color-surface-active)]' : 'bg-surface'
              }`}
            >
              <button
                type="button"
                onClick={() => onSelect(day)}
                aria-pressed={isSelected}
                aria-current={day === today ? 'date' : undefined}
                aria-label={`${formatDay(day, language, { weekday: 'long', day: 'numeric', month: 'long' })}, ${formatHijri(day, language)}, ${
                  list.length ? t('calendar.eventCount').replace('{n}', formatNumber(list.length, language)) : t('calendar.nothingPlanned')
                }`}
                className="absolute inset-0 cursor-pointer focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--color-accent)]"
              />
              <span aria-hidden="true" className="pointer-events-none flex flex-col sm:flex-row items-center sm:justify-between gap-0.5 min-w-0">
                <span
                  className={`shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-sm font-bold ${
                    day === today ? 'bg-accent text-[var(--color-on-accent)]' : inMonth ? 'text-primary' : 'text-muted font-medium'
                  }`}
                >
                  {formatNumber(Number(day.slice(8)), language)}
                </span>
                {hijri && (
                  <span className={`text-xs leading-none sm:pe-1 truncate max-w-full ${hijri.isFirst ? 'font-bold text-accent' : 'font-medium text-muted'}`}>
                    {hijri.label}
                    {hijri.isFirst && <span className="hidden sm:inline"> {hijri.monthName}</span>}
                  </span>
                )}
              </span>
              <span className="sm:hidden pointer-events-none flex gap-0.5 h-1.5" aria-hidden="true">
                {list.slice(0, SHOWN).map((o) => (
                  <span key={o.key} className="w-1.5 h-1.5 rounded-full" style={{ background: colorOf(o.event) }} />
                ))}
              </span>
              <span className="hidden sm:flex flex-col gap-0.5 min-w-0">
                {list.slice(0, list.length > SHOWN ? SHOWN - 1 : SHOWN).map((o) => (
                  <button
                    key={o.key}
                    type="button"
                    onClick={() => onOpen(o)}
                    title={`${o.event.title}, ${timeLabel(o, day, language, t)}`}
                    className="relative h-[22px] px-1.5 rounded-[6px] text-xs font-semibold text-white text-start truncate cursor-pointer hover:brightness-110"
                    style={{ background: colorOf(o.event) }}
                  >
                    {o.event.title}
                  </button>
                ))}
                {list.length > SHOWN && (
                  <span className="pointer-events-none px-1.5 text-xs font-semibold text-secondary">
                    {t('calendar.more').replace('{n}', formatNumber(list.length - SHOWN + 1, language))}
                  </span>
                )}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default MonthView;
