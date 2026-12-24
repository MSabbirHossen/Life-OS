// Prayer time notifications, scheduled by the phone itself. The plugin is
// passed in, so this can be tested with node --test.
import { addDays } from './calendar.js';
import {
  PRAYERS, cityFor, cityName, dateIn, formatPrayerTime, notifiesPrayers, prayerName, prayerTimesOn,
} from './prayerTimes.js';

const CHANNEL_ID = 'prayers';
// Notification IDs 30000–30099 belong to prayers (events use 20000–20099).
const FIRST_ID = 30000;
const LIMIT = 100;
export const PRAYER_DAYS = 14;

export const buildPrayerNotifications = (settings, now, language, t, exact, days = PRAYER_DAYS) => {
  if (!notifiesPrayers(settings)) return [];
  const city = cityFor(settings.city);
  const today = dateIn(now, city.timeZone);
  const list = [];
  for (let day = 0; day < days; day += 1) {
    const times = prayerTimesOn(addDays(today, day), settings);
    for (const id of PRAYERS) {
      const at = new Date(times[id].getTime() - settings.before * 60000);
      if (!settings.muted.includes(id) && at > now) list.push({ id, at, time: times[id] });
    }
  }
  return list.slice(0, LIMIT).map(({ id, at, time }, i, all) => {
    const body = t(settings.before ? 'prayer.soonBody' : 'prayer.nowBody')
      .replace('{prayer}', prayerName(id, t))
      .replace('{time}', formatPrayerTime(time, language, city.timeZone))
      .replace('{city}', cityName(city, language));
    return {
      id: FIRST_ID + i,
      channelId: CHANNEL_ID,
      title: prayerName(id, t),
      // Only opening the app schedules more, so the last one says so.
      body: i === all.length - 1 ? `${body} ${t('prayer.lastBody')}` : body,
      schedule: { at, allowWhileIdle: true },
      isExactNotification: exact,
      extra: { path: '/islamic' },
    };
  });
};

export const cancelPrayerNotifications = async (plugin) => {
  const { notifications: pending } = await plugin.getPending();
  const old = pending.filter((n) => n.id >= FIRST_ID && n.id < FIRST_ID + LIMIT).map((n) => ({ id: n.id }));
  if (old.length) await plugin.cancel({ notifications: old });
};

// Replaces the phone's prayer notifications. Resolves to false when
// notifications are not allowed. Call it one at a time.
export const syncPrayerNotifications = async (plugin, settings, language, t, days) => {
  await cancelPrayerNotifications(plugin);
  if ((await plugin.checkPermissions()).display !== 'granted') return false;
  const exact = (await plugin.checkExactNotificationSetting()).exact_alarm === 'granted';
  const notifications = buildPrayerNotifications(settings, new Date(), language, t, exact, days);
  if (!notifications.length) return true;
  await plugin.createChannel({ id: CHANNEL_ID, name: t('prayer.title'), importance: 4 });
  await plugin.schedule({ notifications });
  return true;
};
