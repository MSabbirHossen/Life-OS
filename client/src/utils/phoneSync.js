// Keeps everything the device shows outside the app current: calendar and
// prayer notifications, and the home screen widget. Everything is passed in,
// so this can be tested with node --test.
import { syncEventReminders, trimEventReminders } from './eventReminders.js';
import { eventLimitFor, prayerDaysFor } from './phoneNotifications.js';
import { cancelPrayerNotifications, syncPrayerNotifications } from './prayerNotifications.js';
import { loadPrayerSettings, notifiesPrayers } from './prayerTimes.js';
import { loadReminders } from './reminders.js';
import { buildWidgetData, eventReminders } from './widgetData.js';

const WIDGET_EVENTS_KEY = 'lifeos_widget_events';

const savedWidgetEvents = (storage) => {
  try {
    const list = JSON.parse(storage.getItem(WIDGET_EVENTS_KEY));
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
};

/**
 * `events` is null when they could not be loaded: the event reminders already on
 * the phone and in the widget then stay. Resolves to false when notifications
 * are not allowed. One failing part does not stop the others.
 */
const run = async ({ plugin, platform, storage, events, today, language, rtl, t, updateWidget, onError }) => {
  const prayer = loadPrayerSettings(storage);
  const limit = eventLimitFor(platform, notifiesPrayers(prayer));
  let allowed = true;
  const attempt = async (name, fn) => {
    try {
      await fn();
    } catch (err) {
      onError(name, err);
    }
  };

  // iOS drops notifications over its limit, so make room before adding any.
  await attempt('prayers', () => cancelPrayerNotifications(plugin));
  await attempt('events', async () => {
    if (events) allowed = await syncEventReminders(plugin, events, language, t, limit);
    else await trimEventReminders(plugin, limit);
  });
  await attempt('prayers', () => syncPrayerNotifications(plugin, prayer, language, t, prayerDaysFor(platform)));
  // The browser has no widget.
  if (updateWidget) await attempt('widget', async () => {
    if (events) storage.setItem(WIDGET_EVENTS_KEY, JSON.stringify(eventReminders(events, today, language, t)));
    await updateWidget(buildWidgetData({
      prayer, daily: loadReminders(storage), events: savedWidgetEvents(storage), today, language, rtl, t,
    }));
  });
  return allowed;
};

let queue = Promise.resolve();

// Runs one at a time, so quick changes cannot overlap.
export const syncPhone = (options) => {
  const result = queue.then(() => run(options));
  queue = result.catch(() => {});
  return result;
};
