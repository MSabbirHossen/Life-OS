import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { comma } from '../../utils/locale';
import { useLanguage } from '../../context/LanguageContext';
import { layoutDay, layoutWeek, toTime } from '../../utils/calendar';
import { formatDay, formatEventTime, formatHour } from '../../utils/eventTime';
import { formatHijri, formatNumber, hijriDay } from '../../utils/hijri';
import { timeLabel } from './DayList';
import { eventVars } from './eventStyles';

const HOUR = 56;
const px = (minutes) => (minutes / 60) * HOUR;
const nowMinutes = () => new Date().getHours() * 60 + new Date().getMinutes();

// The height left on the screen below the element, so that the hours scroll and
// the page around them stays still.
const useRestOfScreen = (ref) => {
  const [height, setHeight] = useState(480);
  useLayoutEffect(() => {
    const measure = () => {
      const top = ref.current.getBoundingClientRect().top + window.scrollY;
      const main = ref.current.closest('main');
      const below = (main ? parseFloat(getComputedStyle(main).paddingBottom) : 0) + 16;
      setHeight(Math.max(260, Math.round(window.innerHeight - top - below)));
    };
    measure();
    // Something above can come or go, such as an error notice.
    const observer = new ResizeObserver(measure);
    observer.observe(document.body);
    window.addEventListener('resize', measure);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [ref]);
  return height;
};

// One or more days hour by hour. Clicking an empty half hour starts a new
// event there; a mouse sees which one before clicking.
export const TimeGrid = ({ days, today, occurrences, onOpen, onAdd, onSelectDay }) => {
  const { t, language } = useLanguage();
  const scroller = useRef(null);
  const [now, setNow] = useState(nowMinutes);
  const columns = { gridTemplateColumns: `3.75rem repeat(${days.length}, minmax(0, 1fr))` };
  const allDay = layoutWeek(occurrences.filter((o) => o.event.allDay), days).items;
  const height = useRestOfScreen(scroller);
  const [slot, setSlot] = useState(null); // The half hour under the mouse: { day, minutes }
  const isWeek = days.length > 1;

  useEffect(() => {
    const id = window.setInterval(() => setNow(nowMinutes()), 60000);
    return () => window.clearInterval(id);
  }, []);

  // Open around the present on today's page, and on the morning of other days.
  const hasToday = days.includes(today);
  useEffect(() => {
    scroller.current.scrollTop = px(hasToday ? Math.max(0, nowMinutes() - 150) : 7 * 60 - 15);
  }, [hasToday]);

  const slotAt = (e) => {
    if (e.target !== e.currentTarget) return null;
    const minutes = ((e.clientY - e.currentTarget.getBoundingClientRect().top) / HOUR) * 60;
    return Math.max(0, Math.min(Math.floor(minutes / 30) * 30, 1410));
  };
  const addAt = (day, e) => {
    const minutes = slotAt(e);
    if (minutes !== null) onAdd(day, toTime(minutes));
  };
  const hoverAt = (day, e) => {
    if (e.pointerType !== 'mouse') return;
    const minutes = slotAt(e);
    if (minutes === null) setSlot(null);
    else if (slot?.day !== day || slot.minutes !== minutes) setSlot({ day, minutes });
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
              aria-label={`${formatDay(day, language, { weekday: 'long', day: 'numeric', month: 'long' })}${comma(language)}${formatHijri(day, language)}`}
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

      {allDay.length > 0 && (
        <div className="grid gap-y-0.5 pb-2 border-b border-theme" style={columns}>
          <span className="text-xs text-muted pe-2 pt-1 text-end" style={{ gridColumn: 1, gridRow: 1 }}>{t('calendar.allDay')}</span>
          {allDay.map(({ occurrence: o, from, to, lane, startsBefore, endsAfter }) => (
            <button
              key={o.key}
              type="button"
              onClick={() => onOpen(o)}
              className={`event-solid ${isWeek ? 'h-7' : 'h-9'} min-w-0 px-2.5 text-[13px] font-semibold text-start truncate cursor-pointer ${
                startsBefore ? '' : 'ms-0.5 rounded-s-[8px]'
              } ${endsAfter ? '' : 'me-0.5 rounded-e-[8px]'}`}
              style={{ ...eventVars(o.event), gridColumn: `${from + 2} / ${to + 3}`, gridRow: lane + 1 }}
            >
              {o.event.title}
            </button>
          ))}
        </div>
      )}

      <div ref={scroller} className="calendar-hours overflow-y-auto" style={{ height }} tabIndex={0} role="region" aria-label={t('calendar.hours')}>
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
              onPointerMove={(e) => hoverAt(day, e)}
              onPointerLeave={() => setSlot(null)}
              className="relative border-s border-theme cursor-pointer min-w-0"
              style={{ backgroundImage: `repeating-linear-gradient(to bottom, var(--color-border) 0 1px, transparent 1px ${HOUR}px)` }}
            >
              {slot?.day === day && (
                <span
                  className="absolute inset-x-1 rounded-[8px] border-2 border-dashed border-accent text-accent text-xs font-semibold px-2 flex items-center pointer-events-none"
                  style={{ top: px(slot.minutes), height: px(30) }}
                  aria-hidden="true"
                >
                  + {formatEventTime(toTime(slot.minutes), language)}
                </span>
              )}
              {layoutDay(occurrences, day).map(({ occurrence: o, top, bottom, column, columns: count }) => (
                <button
                  key={o.key}
                  type="button"
                  onClick={() => onOpen(o)}
                  className="event-soft absolute z-[1] rounded-[8px] ps-3 pe-1.5 py-1 text-start overflow-hidden cursor-pointer border border-[var(--color-surface)] flex flex-col"
                  style={{
                    ...eventVars(o.event),
                    top: px(top),
                    height: px(bottom - top),
                    insetInlineStart: `${(column / count) * 100}%`,
                    width: `${100 / count}%`,
                  }}
                >
                  <span className="event-line absolute inset-y-0 start-0 w-1" aria-hidden="true" />
                  <span className={`text-[13px] leading-tight font-bold ${bottom - top >= 60 ? 'line-clamp-2' : 'truncate'}`}>{o.event.title}</span>
                  {bottom - top >= 45 && <span className="text-xs text-secondary truncate">{timeLabel(o, day, language, t)}</span>}
                  {bottom - top >= 90 && o.event.location && <span className="text-xs text-secondary truncate">{o.event.location}</span>}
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
