// Reminders for calendar events, scheduled by the phone itself. The plugin is
// passed in, so this can be tested with node --test.
import { addDays, occurrencesBetween } from './calendar.js';
import { formatEventTime } from './eventTime.js';
import { localeOf } from './locale.js';

export const CALENDAR_CHANGED = 'lifeos-calendar-changed';
export const DAYS_AHEAD = 60;
const CHANNEL_ID = 'events';
// Android notification IDs 20000–20099 belong to events; the daily reminders
// use 1001 and up.
const FIRST_ID = 20000;
const LIMIT = 100;
// All-day events have no start time, so their reminders count from 9 in the morning.
const ALL_DAY_TIME = '09:00';

const localDate = (date, time) => {
  const [y, m, d] = date.split('-').map(Number);
  const [h, min] = time.split(':').map(Number);
  return new Date(y, m - 1, d, h, min);
};
const dayOf = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const buildEventNotifications = (events, now, language, t, exact, limit = LIMIT) => {
  const today = dayOf(now);
  return occurrencesBetween(events.filter((e) => Number.isInteger(e.reminderMinutes)), today, addDays(today, DAYS_AHEAD))
    .map((o) => {
      const at = localDate(o.start, o.event.allDay ? ALL_DAY_TIME : o.event.startTime);
      at.setMinutes(at.getMinutes() - o.event.reminderMinutes);
      return { ...o, at };
    })
    .filter((o) => o.at > now)
    .sort((a, b) => a.at - b.at)
    .slice(0, limit)
    .map(({ event, start, at }, i) => {
      const day = dayOf(at) === start
        ? ''
        : localDate(start, '00:00').toLocaleDateString(localeOf(language), { weekday: 'short', day: 'numeric', month: 'short' });
      const time = event.allDay ? t('calendar.allDay') : formatEventTime(event.startTime, language);
      return {
        id: FIRST_ID + i,
        channelId: CHANNEL_ID,
        title: event.title,
        body: [day, time, event.location].filter(Boolean).join(' · '),
        schedule: { at, allowWhileIdle: true },
        isExactNotification: exact,
        extra: { path: '/calendar', date: start },
      };
    });
};

const replaceAll = async (plugin, events, language, t, limit) => {
  const { notifications: pending } = await plugin.getPending();
  const old = pending.filter((n) => n.id >= FIRST_ID && n.id < FIRST_ID + LIMIT).map((n) => ({ id: n.id }));
  if (old.length) await plugin.cancel({ notifications: old });
  if ((await plugin.checkPermissions()).display !== 'granted') return false;
  const exact = (await plugin.checkExactNotificationSetting()).exact_alarm === 'granted';
  const notifications = buildEventNotifications(events, new Date(), language, t, exact, limit);
  if (!notifications.length) return true;
  await plugin.createChannel({ id: CHANNEL_ID, name: t('calendar.title'), importance: 4 });
  await plugin.schedule({ notifications });
  return true;
};

// Keeps only the first `limit` event reminders (they are numbered in order of
// time), when the events cannot be loaded but the phone's room for them shrank.
export const trimEventReminders = async (plugin, limit = LIMIT) => {
  const { notifications: pending } = await plugin.getPending();
  const over = pending.filter((n) => n.id >= FIRST_ID + limit && n.id < FIRST_ID + LIMIT).map((n) => ({ id: n.id }));
  if (over.length) await plugin.cancel({ notifications: over });
};

let queue = Promise.resolve();

// Makes the phone's event reminders match `events`. Runs one at a time.
// Resolves to false when notifications are not allowed. `limit` may not exceed LIMIT.
export const syncEventReminders = (plugin, events, language, t, limit) => {
  const run = queue.then(() => replaceAll(plugin, events, language, t, limit));
  queue = run.catch(() => {});
  return run;
};
