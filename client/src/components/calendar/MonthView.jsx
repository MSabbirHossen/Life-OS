import React, { useEffect, useRef } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { addDays, addMonths, layoutWeek, monthGrid, onDay } from '../../utils/calendar';
import { formatDay } from '../../utils/eventTime';
import { formatHijri, formatNumber, hijriDay } from '../../utils/hijri';
import { timeLabel } from './DayList';
import { eventVars } from './eventStyles';

const ROWS = 3;
const WEEKDAYS = [0, 1, 2, 3, 4, 5, 6];

// A month of weeks. Phones show a dot per event; wide screens show titles, with
// a single bar for an event that lasts several days. Picking a day shows its
// events in the list beside or below.
export const MonthView = ({ date, today, occurrences, wide, onSelect, onOpen }) => {
  const { t, language, isRTL } = useLanguage();
  const root = useRef(null);
  const moved = useRef(false);
  const days = monthGrid(date);
  const month = date.slice(0, 7);
  const weeks = Array.from({ length: days.length / 7 }, (_, i) => days.slice(i * 7, i * 7 + 7));

  // Arrow keys walk the days, so the grid is one stop for the Tab key.
  const onKeyDown = (e) => {
    if (!e.target.dataset.day) return;
    const forward = isRTL ? -1 : 1;
    const next = {
      ArrowRight: () => addDays(date, forward),
      ArrowLeft: () => addDays(date, -forward),
      ArrowDown: () => addDays(date, 7),
      ArrowUp: () => addDays(date, -7),
      PageDown: () => addMonths(date, 1),
      PageUp: () => addMonths(date, -1),
    }[e.key];
    if (!next) return;
    e.preventDefault();
    moved.current = true;
    onSelect(next());
  };
  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    root.current.querySelector(`[data-day="${date}"]`)?.focus();
  }, [date]);

  const dayButton = (day, className, style, children) => {
    const count = onDay(occurrences, day).length;
    return (
      <button
        key={day}
        type="button"
        data-day={day}
        tabIndex={day === date ? 0 : -1}
        onClick={() => onSelect(day)}
        aria-pressed={day === date}
        aria-current={day === today ? 'date' : undefined}
        aria-label={`${formatDay(day, language, { weekday: 'long', day: 'numeric', month: 'long' })}, ${formatHijri(day, language)}, ${
          count ? t('calendar.eventCount').replace('{n}', formatNumber(count, language)) : t('calendar.nothingPlanned')
        }`}
        className={`cursor-pointer min-w-0 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--color-accent)] ${className}`}
        style={style}
      >
        {children}
      </button>
    );
  };

  const phoneDay = (day) => {
    const selected = day === date;
    const list = onDay(occurrences, day);
    const hijri = hijriDay(day, language);
    const color = selected
      ? 'bg-accent text-[var(--color-on-accent)]'
      : day === today
        ? 'bg-[var(--color-accent-light)] text-accent'
        : day.startsWith(month)
          ? 'text-primary'
          : 'text-muted opacity-60';
    return dayButton(
      day,
      `h-[3.375rem] rounded-2xl flex flex-col items-center justify-center gap-[3px] transition-colors ${color}`,
      undefined,
      <>
        <span className="text-base leading-none font-bold">{formatNumber(Number(day.slice(8)), language)}</span>
        {hijri && <span className={`text-[11px] leading-none ${hijri.isFirst ? 'font-bold' : 'font-medium'} ${selected ? '' : hijri.isFirst ? 'text-accent' : 'text-muted'}`}>{hijri.label}</span>}
        <span className="flex gap-0.5 h-1.5" aria-hidden="true">
          {list.slice(0, 3).map((o) => (
            <span key={o.key} className="event-line w-1.5 h-1.5 rounded-full" style={selected ? { background: 'currentColor' } : eventVars(o.event)} />
          ))}
        </span>
      </>
    );
  };

  const wideWeek = (week) => {
    const { items, hidden } = layoutWeek(occurrences, week, ROWS);
    return (
      <div
        key={week[0]}
        className="grid border-t border-theme"
        style={{ gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gridTemplateRows: `2.375rem repeat(${ROWS}, 1.625rem) 1.375rem` }}
      >
        {week.map((day, i) => {
          const selected = day === date;
          const hijri = hijriDay(day, language);
          return dayButton(
            day,
            `flex items-start justify-between gap-1 p-1.5 transition-colors ${i ? 'border-s border-theme' : ''} ${
              selected ? 'bg-[var(--color-surface-active)]' : 'hover:bg-[var(--color-surface-hover)]'
            }`,
            { gridColumn: i + 1, gridRow: '1 / -1' },
            <>
              <span
                className={`shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-sm font-bold ${
                  day === today
                    ? 'bg-accent text-[var(--color-on-accent)]'
                    : selected
                      ? 'text-accent'
                      : day.startsWith(month)
                        ? 'text-primary'
                        : 'text-muted font-medium'
                }`}
              >
                {formatNumber(Number(day.slice(8)), language)}
              </span>
              {hijri && (
                <span className={`text-xs leading-7 pe-0.5 truncate ${hijri.isFirst ? 'font-bold text-accent' : 'font-medium text-muted'}`}>
                  {hijri.label}
                  {hijri.isFirst && ` ${hijri.monthName}`}
                </span>
              )}
            </>
          );
        })}
        {items.map(({ occurrence: o, from, to, lane, bar, startsBefore, endsAfter }) => (
          <button
            key={o.key}
            type="button"
            onClick={() => onOpen(o)}
            title={`${o.event.title}, ${timeLabel(o, week[from], language, t)}`}
            className={`relative h-6 min-w-0 px-2 text-xs font-semibold text-start cursor-pointer flex items-center gap-1.5 ${bar ? 'event-solid' : 'event-soft'} ${
              startsBefore ? '' : 'ms-1 rounded-s-[8px]'
            } ${endsAfter ? '' : 'me-1 rounded-e-[8px]'}`}
            style={{ ...eventVars(o.event), gridColumn: `${from + 1} / ${to + 2}`, gridRow: lane + 2 }}
          >
            {!bar && <span className="event-line w-1.5 h-1.5 rounded-full shrink-0" aria-hidden="true" />}
            <span className="truncate">{o.event.title}</span>
          </button>
        ))}
        {hidden.map((n, i) =>
          n > 0 && (
            <span key={week[i]} className="pointer-events-none px-2.5 text-xs font-semibold text-secondary truncate" style={{ gridColumn: i + 1, gridRow: ROWS + 2 }}>
              {t('calendar.more').replace('{n}', formatNumber(n, language))}
            </span>
          )
        )}
      </div>
    );
  };

  return (
    <div ref={root} onKeyDown={onKeyDown}>
      <div className="grid grid-cols-7 pb-2" aria-hidden="true">
        {WEEKDAYS.map((i) => (
          <span key={i} className="text-center text-[13px] font-semibold text-muted truncate">
            {formatDay(days[i], language, { weekday: 'short' })}
          </span>
        ))}
      </div>
      {wide ? weeks.map(wideWeek) : <div className="grid grid-cols-7 gap-0.5">{days.map(phoneDay)}</div>}
    </div>
  );
};

export default MonthView;
