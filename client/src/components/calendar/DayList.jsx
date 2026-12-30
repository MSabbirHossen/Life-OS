import React from 'react';
import { Bell, Check, MapPin, Plus, Repeat } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { isOver, onDay, partOnDay } from '../../utils/calendar';
import { getFormattedDate } from '../../utils/dateHelpers';
import { formatEventTime } from '../../utils/eventTime';
import { eventVars } from './eventStyles';

// The hours an event takes up on one day, in the reader's language.
export const timeLabel = ({ event, start, end }, date, language, t) => {
  if (event.allDay || (date > start && date < end)) return t('calendar.allDay');
  const from = formatEventTime(event.startTime, language);
  const to = formatEventTime(event.endTime, language);
  if (start === end) return event.startTime === event.endTime ? from : `${from} – ${to}`;
  return (date === start ? t('calendar.from') : t('calendar.until')).replace('{time}', date === start ? from : to);
};

// 'past', 'now' or 'next' for a timed event of today, otherwise ''.
const stateOf = (occurrence, date) => {
  if (occurrence.event.allDay || date !== getFormattedDate()) return '';
  const { from, to } = partOnDay(occurrence, date);
  const now = new Date().getHours() * 60 + new Date().getMinutes();
  if (now < from) return 'next';
  return now < to ? 'now' : 'past';
};

// One day's events in order. With onAdd, an empty day offers to add one. Events
// whose time has passed have a button to mark them as done.
export const DayList = ({ occurrences, date, onOpen, onAdd, onDone }) => {
  const { t, language } = useLanguage();
  const list = onDay(occurrences, date);

  if (!list.length) {
    if (!onAdd) return <p className="text-sm text-muted py-2">{t('calendar.nothingPlanned')}</p>;
    return (
      <button
        type="button"
        onClick={() => onAdd(date)}
        className="w-full min-h-16 px-4 rounded-2xl border-2 border-dashed border-theme hover:border-accent text-start flex items-center gap-3 cursor-pointer transition-colors"
      >
        <span className="w-9 h-9 rounded-xl bg-subtle text-accent flex items-center justify-center shrink-0" aria-hidden="true">
          <Plus className="w-5 h-5" />
        </span>
        <span className="flex flex-col">
          <span className="text-[15px] font-semibold text-primary">{t('calendar.nothingPlanned')}</span>
          <span className="text-[13px] text-muted">{t('calendar.addEvent')}</span>
        </span>
      </button>
    );
  }

  return (
    <ul className="flex flex-col gap-2">
      {list.map((o) => {
        const state = stateOf(o, date);
        return (
          <li key={o.key} style={eventVars(o.event)} className="event-soft rounded-2xl flex items-center">
            <button
              type="button"
              onClick={() => onOpen(o)}
              className="flex-1 min-w-0 min-h-14 flex items-stretch gap-3 p-3 rounded-2xl text-start cursor-pointer"
            >
              <span className={`event-line w-1.5 rounded-full shrink-0 ${state === 'past' ? 'opacity-40' : ''}`} aria-hidden="true" />
              <span className="flex-1 min-w-0 flex flex-col gap-0.5">
                <span className={`text-[15px] font-bold break-words ${state === 'past' ? 'text-secondary' : 'text-primary'}`}>{o.event.title}</span>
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
              <span className="flex items-center gap-1.5 text-secondary shrink-0">
                {state === 'now' && (
                  <span className="h-6 px-2 rounded-full bg-accent text-[var(--color-on-accent)] text-xs font-bold inline-flex items-center">{t('calendar.now')}</span>
                )}
                {o.event.reminderMinutes != null && <Bell className="w-3.5 h-3.5" role="img" aria-label={t('calendar.reminder')} />}
                {o.event.repeat && o.event.repeat !== 'none' && <Repeat className="w-3.5 h-3.5" role="img" aria-label={t('calendar.repeats')} />}
              </span>
            </button>
            {onDone && isOver(o) && (
              <button
                type="button"
                onClick={() => onDone(o)}
                aria-label={`${t('calendar.markDone')}: ${o.event.title}`}
                title={t('calendar.markDone')}
                className="group shrink-0 w-11 h-11 me-1.5 rounded-full flex items-center justify-center cursor-pointer"
              >
                <span className="w-7 h-7 rounded-full border-2 border-[var(--color-accent)] text-accent group-hover:bg-accent group-hover:text-[var(--color-on-accent)] flex items-center justify-center transition-colors" aria-hidden="true">
                  <Check className="w-4 h-4" strokeWidth={3} />
                </span>
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
};

export default DayList;
