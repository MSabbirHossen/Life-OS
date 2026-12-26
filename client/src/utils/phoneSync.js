// Keeps everything the device shows outside the app current: calendar,
// prayer and verse notifications, and the home screen widget. Everything is passed in,
// so this can be tested with node --test.
import { syncEventReminders, trimEventReminders } from './eventReminders.js';
import { askLimitFor, eventLimitFor, prayerDaysFor, verseLimitFor } from './phoneNotifications.js';
import { loadLogged } from './prayerLog.js';
import { cancelPrayerNotifications, syncPrayerNotifications } from './prayerNotifications.js';
import { asksPrayers, loadPrayerSettings, notifiesPrayers } from './prayerTimes.js';
import { loadReminders } from './reminders.js';
import { buildVerseNotifications, cancelVerseNotifications, loadVerseSettings, scheduleVerseAlarms, scheduleVerseNotifications } from './verses.js';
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
const run = async ({ plugin, platform, storage, events, today, language, rtl, t, updateWidget, verseAlarms, loadVerses, onError }) => {
  const prayer = loadPrayerSettings(storage);
  const versesOn = loadVerseSettings(storage).on;
  const asksOn = asksPrayers(prayer);
  const limit = eventLimitFor(platform, notifiesPrayers(prayer), versesOn, asksOn);
  let allowed = true;
  const attempt = async (name, fn) => {
    try {
      await fn();
    } catch (err) {
      onError(name, err);
    }
  };

  // When their texts cannot be read, the verses already on the phone stay.
  let verses = null;
  await attempt('verses', async () => {
    verses = await buildVerseNotifications(storage, new Date(), language, t, {
      limit: verseLimitFor(platform), load: loadVerses, full: platform === 'ios',
    });
  });

  // iOS drops notifications over its limit, so make room before adding any.
  if (verses) await attempt('verses', () => cancelVerseNotifications(plugin));
  await attempt('prayers', () => cancelPrayerNotifications(plugin));
  await attempt('events', async () => {
    if (events) allowed = await syncEventReminders(plugin, events, language, t, limit);
    else await trimEventReminders(plugin, limit);
  });
  await attempt('prayers', () => syncPrayerNotifications(plugin, prayer, language, t, {
    days: prayerDaysFor(platform, versesOn, asksOn), logged: loadLogged(storage), askLimit: askLimitFor(platform),
  }));
  if (verses) await attempt('verses', () => (
    verseAlarms ? scheduleVerseAlarms(verseAlarms, verses, t) : scheduleVerseNotifications(plugin, verses, t)
  ));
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
