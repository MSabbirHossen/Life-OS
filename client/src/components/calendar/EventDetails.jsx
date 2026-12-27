import React from 'react';
import { AlignLeft, Bell, CalendarClock, MapPin, Repeat } from 'lucide-react';
import { comma } from '../../utils/locale';
import { useLanguage } from '../../context/LanguageContext';
import { weekOf } from '../../utils/calendar';
import { formatDay } from '../../utils/eventTime';
import { formatHijri } from '../../utils/hijri';
import { timeLabel } from './DayList';
import { eventVars } from './eventStyles';

const Row = ({ icon: Icon, children }) => (
  <li className="flex items-start gap-3">
    <span className="w-9 h-9 rounded-xl bg-subtle text-secondary flex items-center justify-center shrink-0" aria-hidden="true">
      <Icon className="w-[18px] h-[18px]" />
    </span>
    <span className="min-w-0 flex-1 min-h-9 flex flex-col justify-center gap-0.5 text-[15px] text-primary break-words">{children}</span>
  </li>
);

// Everything about one event, to read.
export const EventDetails = ({ occurrence }) => {
  const { t, language } = useLanguage();
  const { event, start, end } = occurrence;
  const day = (date) => formatDay(date, language, { weekday: 'long', day: 'numeric', month: 'long' });
  const short = (date) => formatDay(date, language, { day: 'numeric', month: 'short', year: 'numeric' });
  const repeats = event.repeat && event.repeat !== 'none';
  const week = weekOf(start);

  return (
    <ul className="flex flex-col gap-3.5">
      <li className="event-line h-1.5 w-14 rounded-full" style={eventVars(event)} aria-hidden="true" />
      <Row icon={CalendarClock}>
        <span className="font-bold">{start === end ? day(start) : `${day(start)} – ${day(end)}`}</span>
        <span className="text-sm text-secondary">
          {event.allDay || start === end
            ? timeLabel(occurrence, start, language, t)
            : `${timeLabel(occurrence, start, language, t)}${comma(language)}${timeLabel(occurrence, end, language, t)}`}
        </span>
        <span className="text-sm text-muted">{formatHijri(start, language)}</span>
      </Row>
      {repeats && (
        <Row icon={Repeat}>
          <span>{t(`calendar.repeatOptions.${event.repeat}`)}</span>
          {(event.repeatDays?.length > 0 || event.repeatUntil) && (
            <span className="text-sm text-secondary">
              {[
                event.repeatDays?.map((d) => formatDay(week[d], language, { weekday: 'short' })).join(' · '),
                event.repeatUntil && t('calendar.until').replace('{time}', short(event.repeatUntil)),
              ].filter(Boolean).join(' – ')}
            </span>
          )}
        </Row>
      )}
      {event.reminderMinutes != null && (
        <Row icon={Bell}>{t(`calendar.${event.allDay ? 'allDayReminders' : 'reminders'}.m${event.reminderMinutes}`)}</Row>
      )}
      {event.location && <Row icon={MapPin}>{event.location}</Row>}
      {event.notes && (
        <Row icon={AlignLeft}>
          <span className="whitespace-pre-wrap">{event.notes}</span>
        </Row>
      )}
    </ul>
  );
};

export default EventDetails;
