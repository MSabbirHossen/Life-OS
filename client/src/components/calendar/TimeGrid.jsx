import React, { useEffect, useRef, useState } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { layoutDay, onDay, toTime } from '../../utils/calendar';
import { formatDay, formatHour } from '../../utils/eventTime';
import { formatHijri, formatNumber, hijriDay } from '../../utils/hijri';
import { timeLabel } from './DayList';
import { colorOf } from './eventStyles';

const HOUR = 56;
const px = (minutes) => (minutes / 60) * HOUR;
const nowMinutes = () => new Date().getHours() * 60 + new Date().getMinutes();

// One or more days hour by hour. Clicking an empty half hour starts a new
// event there.
export const TimeGrid = ({ days, today, occurrences, onOpen, onAdd, onSelectDay }) => {
  const { t, language } = useLanguage();
  const scroller = useRef(null);
  const [now, setNow] = useState(nowMinutes);
  const columns = { gridTemplateColumns: `3.75rem repeat(${days.length}, minmax(0, 1fr))` };
  const allDay = days.map((day) => onDay(occurrences, day).filter((o) => o.event.allDay));
  const isWeek = days.length > 1;

  useEffect(() => {
    const id = window.setInterval(() => setNow(nowMinutes()), 60000);
    return () => window.clearInterval(id);
  }, []);

  // Open on the working day rather than at midnight.
  useEffect(() => {
    if (scroller.current) scroller.current.scrollTop = px(Math.max(0, Math.min(nowMinutes() - 90, 7 * 60)));
  }, []);

  const addAt = (day, e) => {
    if (e.target !== e.currentTarget) return;
    const minutes = ((e.clientY - e.currentTarget.getBoundingClientRect().top) / HOUR) * 60;
    onAdd(day, toTime(Math.max(0, Math.min(Math.floor(minutes / 30) * 30, 1410))));
  };

  return (
    <div className="min-w-0">
      {isWeek && (
        <div className="grid pb-2" style={columns}>
          <span />
          {days.map((day) => (
            <button
              key={day}
              type="button"
              onClick={() => onSelectDay(day)}
              aria-current={day === today ? 'date' : undefined}
              aria-label={`${formatDay(day, language, { weekday: 'long', day: 'numeric', month: 'long' })}, ${formatHijri(day, language)}`}
              className="flex flex-col items-center gap-0.5 rounded-xl py-1 cursor-pointer hover:bg-subtle"
            >
              <span className="text-[13px] font-semibold text-muted">{formatDay(day, language, { weekday: 'short' })}</span>
              <span className={`w-9 h-9 rounded-full flex items-center justify-center text-lg font-bold ${day === today ? 'bg-accent text-[var(--color-on-accent)]' : 'text-primary'}`}>
                {formatNumber(Number(day.slice(8)), language)}
              </span>
              <span className="text-xs font-medium text-muted">{hijriDay(day, language)?.label}</span>
            </button>
          ))}
        </div>
      )}

      {allDay.some((list) => list.length) && (
        <div className="grid pb-2 border-b border-theme" style={columns}>
          <span className="text-xs text-muted pe-2 pt-1 text-end">{t('calendar.allDay')}</span>
          {allDay.map((list, i) => (
            <div key={days[i]} className="flex flex-col gap-0.5 px-0.5 min-w-0">
              {list.map((o) => (
                <button
                  key={o.key}
                  type="button"
                  onClick={() => onOpen(o)}
                  className={`${isWeek ? 'h-6' : 'h-9'} px-2 rounded-[8px] text-[13px] font-semibold text-white text-start truncate cursor-pointer hover:brightness-110`}
                  style={{ background: colorOf(o.event) }}
                >
                  {o.event.title}
                </button>
              ))}
            </div>
          ))}
        </div>
      )}

      <div ref={scroller} className="calendar-hours overflow-y-auto overscroll-contain" tabIndex={0} role="region" aria-label={t('calendar.hours')}>
        <div className="grid relative" style={{ ...columns, height: HOUR * 24 }}>
          <div className="relative" aria-hidden="true">
            {Array.from({ length: 23 }, (_, i) => (
              <span key={i} className="absolute end-2 -translate-y-1/2 text-xs text-muted whitespace-nowrap" style={{ top: HOUR * (i + 1) }}>
                {formatHour(i + 1, language)}
              </span>
            ))}
          </div>
          {days.map((day) => (
            <div
              key={day}
              onClick={(e) => addAt(day, e)}
              className="relative border-s border-theme cursor-pointer min-w-0"
              style={{ backgroundImage: `repeating-linear-gradient(to bottom, var(--color-border) 0 1px, transparent 1px ${HOUR}px)` }}
            >
              {layoutDay(occurrences, day).map(({ occurrence: o, top, bottom, column, columns: count }) => (
                <button
                  key={o.key}
                  type="button"
                  onClick={() => onOpen(o)}
                  className="absolute z-[1] rounded-[8px] px-2 py-1 text-start text-white overflow-hidden cursor-pointer hover:brightness-110 border border-[var(--color-surface)] flex flex-col"
                  style={{
                    background: colorOf(o.event),
                    top: px(top),
                    height: px(bottom - top),
                    insetInlineStart: `${(column / count) * 100}%`,
                    width: `${100 / count}%`,
                  }}
                >
                  <span className={`text-[13px] leading-tight font-bold ${bottom - top >= 60 ? 'line-clamp-2' : 'truncate'}`}>{o.event.title}</span>
                  {bottom - top >= 45 && <span className="text-xs truncate">{timeLabel(o, day, language, t)}</span>}
                  {bottom - top >= 90 && o.event.location && <span className="text-xs truncate">{o.event.location}</span>}
                </button>
              ))}
              {day === today && (
                <span className="absolute inset-x-0 z-[2] h-0.5 bg-[var(--color-danger)] pointer-events-none" style={{ top: px(now) }} aria-hidden="true">
                  <span className="absolute -start-1 -top-1 w-2.5 h-2.5 rounded-full bg-[var(--color-danger)]" />
                </span>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default TimeGrid;
