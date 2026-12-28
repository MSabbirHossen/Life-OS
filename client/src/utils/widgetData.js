// What the home screen widget shows. The app prepares every text in the
// reader's language, so the native widgets only pick what is current.
import { addDays, occurrencesBetween } from './calendar.js';
import { formatDay, formatEventTime } from './eventTime.js';
import { formatHijri } from './hijri.js';
import { PRAYERS, cityFor, cityName, clockArcs, forbiddenTimes, formatPrayerTime, prayerName, prayerTimesOn } from './prayerTimes.js';
import { REMINDERS } from './reminders.js';

export const WIDGET_DAYS = 30;
const REMINDER_DAYS = 7;
const REMINDER_LIMIT = 40;

const localTime = (date, time) => {
  const [y, m, d] = date.split('-').map(Number);
  const [h, min] = time.split(':').map(Number);
  return new Date(y, m - 1, d, h, min).getTime();
};

// Calendar events with a reminder: { title, detail, at } until they start
// (all-day events until the day ends).
export const eventReminders = (events, today, language, t) =>
  occurrencesBetween(events.filter((e) => Number.isInteger(e.reminderMinutes)), today, addDays(today, WIDGET_DAYS))
    .filter((o) => o.start >= today)
    .map(({ event, start }) => {
      const day = formatDay(start, language, { weekday: 'short', day: 'numeric', month: 'short' });
      return {
        title: event.title,
        detail: `${day} · ${event.allDay ? t('calendar.allDay') : formatEventTime(event.startTime, language)}`,
        at: event.allDay ? localTime(addDays(start, 1), '00:00') : localTime(start, event.startTime),
      };
    })
    .sort((a, b) => a.at - b.at)
    .slice(0, REMINDER_LIMIT);

// The daily reminders that are on, for the coming week.
const dailyReminders = (settings, today, language, t) =>
  REMINDERS.filter((r) => settings[r.id].on).flatMap((r) =>
    Array.from({ length: REMINDER_DAYS }, (_, i) => {
      const date = addDays(today, i);
      return {
        title: t(r.labelKey),
        detail: `${formatDay(date, language, { weekday: 'short' })} · ${formatEventTime(settings[r.id].time, language)}`,
        at: localTime(date, settings[r.id].time),
      };
    })
  );

export const buildWidgetData = ({ prayer, daily, events, today, language, rtl, t }) => {
  const city = cityFor(prayer.city);
  return {
    language,
    rtl,
    city: city ? cityName(city, language) : '',
    clock: prayer.clock,
    // The notification that stays in the panel (Android).
    countdown: prayer.countdown,
    // From yesterday, for phones in another time zone than the city.
    days: Array.from({ length: WIDGET_DAYS + 1 }, (_, i) => {
      const date = addDays(today, i - 1);
      const times = prayerTimesOn(date, prayer);
      return {
        date,
        hijri: formatHijri(date, language),
        gregorian: formatDay(date, language, { weekday: 'short', day: 'numeric', month: 'short' }),
        prayers: times
          ? PRAYERS.map((id) => ({ name: prayerName(id, t), at: times[id].getTime(), time: formatPrayerTime(times[id], language, city.timeZone) }))
          : [],
        arcs: times ? clockArcs(date, prayer).map(({ from, to }) => ({ from, to })) : [],
        forbidden: forbiddenTimes(date, prayer).map(({ from, to }) => ({ from, to })),
      };
    }),
    reminders: [...events, ...dailyReminders(daily, today, language, t)].sort((a, b) => a.at - b.at).slice(0, REMINDER_LIMIT),
    labels: {
      next: t('prayer.next'),
      now: t('prayer.now'),
      remaining: t('prayer.remaining'),
      reminders: t('reminders.title'),
      noReminders: t('prayer.noReminders'),
      chooseCity: t('prayer.chooseCity'),
      open: t('prayer.openToUpdate'),
      countdown: t('prayer.countdown'),
      adhkar: t('deen.adhkar'),
      times: t('prayer.title'),
    },
  };
};
