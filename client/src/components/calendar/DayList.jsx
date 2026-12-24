import React from 'react';
import { MapPin, Repeat, Bell } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { onDay } from '../../utils/calendar';
import { formatEventTime } from '../../utils/eventTime';
import { colorOf } from './eventStyles';

// The hours an event takes up on one day, in the reader's language.
export const timeLabel = ({ event, start, end }, date, language, t) => {
  if (event.allDay || (date > start && date < end)) return t('calendar.allDay');
  const from = formatEventTime(event.startTime, language);
  const to = formatEventTime(event.endTime, language);
  if (start === end) return event.startTime === event.endTime ? from : `${from} – ${to}`;
  return (date === start ? t('calendar.from') : t('calendar.until')).replace('{time}', date === start ? from : to);
};

export const DayList = ({ occurrences, date, onOpen }) => {
  const { t, language } = useLanguage();
  const list = onDay(occurrences, date);
  if (!list.length) return <p className="text-sm text-muted py-2">{t('calendar.nothingPlanned')}</p>;

  return (
    <ul className="flex flex-col gap-2">
      {list.map((o) => (
        <li key={o.key}>
          <button
            type="button"
            onClick={() => onOpen(o)}
            className="w-full min-h-14 flex items-stretch gap-3 p-3 rounded-2xl bg-subtle hover:bg-[var(--color-surface-active)] text-start cursor-pointer transition-colors"
          >
            <span className="w-1.5 rounded-full shrink-0" style={{ background: colorOf(o.event) }} aria-hidden="true" />
            <span className="flex-1 min-w-0 flex flex-col gap-0.5">
              <span className="text-[15px] font-bold text-primary break-words">{o.event.title}</span>
              <span className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[13px] text-secondary">
                <span>{timeLabel(o, date, language, t)}</span>
                {o.event.location && (
                  <span className="inline-flex items-center gap-1 min-w-0">
                    <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">{o.event.location}</span>
                  </span>
                )}
              </span>
            </span>
            <span className="flex items-center gap-1.5 text-muted shrink-0">
              {o.event.reminderMinutes != null && <Bell className="w-3.5 h-3.5" role="img" aria-label={t('calendar.reminder')} />}
              {o.event.repeat && o.event.repeat !== 'none' && <Repeat className="w-3.5 h-3.5" role="img" aria-label={t('calendar.repeats')} />}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
};

export default DayList;
