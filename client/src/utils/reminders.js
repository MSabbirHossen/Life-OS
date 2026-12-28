// Daily reminders, scheduled by the phone itself (no server, works offline and
// for guests). The plugin and storage are passed in, so this can be unit-tested
// with node --test.
import { prayerToRecord } from './prayerLog.js';
import { VERSES_PATH, parseItem } from './verses.js';

export const STORAGE_KEY = 'lifeos_reminders';
export const REMINDERS_CHANGED = 'lifeos-reminders-changed';
const ASKED_KEY = 'lifeos_reminders_asked';
const CHANNEL_ID = 'reminders';

// One reminder per kind of entry. `number` is the Android notification ID: never
// reuse or change one. Only the general daily reminder is on by default.
export const REMINDERS = [
  { id: 'daily', number: 1001, path: '/dashboard', labelKey: 'reminders.daily', time: '21:00', on: true },
  { id: 'prayer', number: 1002, path: '/islamic', labelKey: 'subnav.islamic', time: '20:30' },
  { id: 'qada', number: 1003, path: '/qada-matrix', labelKey: 'subnav.qada', time: '20:15' },
  { id: 'fasting', number: 1004, path: '/islamic-fasting', labelKey: 'subnav.fasting', time: '19:00' },
  { id: 'habits', number: 1005, path: '/habits', labelKey: 'subnav.habits', time: '20:00' },
  { id: 'goals', number: 1006, path: '/goals', labelKey: 'subnav.goals', time: '09:00' },
  { id: 'focus', number: 1007, path: '/time-tracker', labelKey: 'subnav.focus', time: '10:00' },
  { id: 'study', number: 1008, path: '/study', labelKey: 'subnav.study', time: '17:00' },
  { id: 'workout', number: 1009, path: '/fitness', labelKey: 'subnav.fitness', time: '18:00' },
  { id: 'meals', number: 1010, path: '/calories', labelKey: 'subnav.nutrition', time: '13:00' },
  { id: 'money', number: 1011, path: '/finance', labelKey: 'subnav.money', time: '20:45' },
  { id: 'journal', number: 1012, path: '/journal', labelKey: 'subnav.journal', time: '21:30' },
];

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

// Saved choices merged over the defaults: { daily: { on, time }, ... }
export const loadReminders = (storage) => {
  let saved = {};
  try {
    saved = JSON.parse(storage.getItem(STORAGE_KEY)) || {};
  } catch {
    // Unreadable settings: use the defaults.
  }
  return Object.fromEntries(
    REMINDERS.map((r) => {
      const s = saved[r.id] || {};
      return [r.id, {
        on: typeof s.on === 'boolean' ? s.on : Boolean(r.on),
        time: TIME.test(s.time) ? s.time : r.time,
      }];
    })
  );
};

export const saveReminders = (storage, settings) => storage.setItem(STORAGE_KEY, JSON.stringify(settings));

export const buildNotifications = (settings, t, exact) =>
  REMINDERS.filter((r) => settings[r.id].on).map((r) => {
    const [hour, minute] = settings[r.id].time.split(':').map(Number);
    return {
      id: r.number,
      channelId: CHANNEL_ID,
      title: r.id === 'daily' ? t('common.appName') : t(r.labelKey),
      body: t(`reminders.body.${r.id}`),
      schedule: { on: { hour, minute, second: 0 }, allowWhileIdle: true },
      // Asking for an exact alarm without the permission opens a system screen.
      isExactNotification: exact,
      extra: { path: r.path },
    };
  });

const replaceAll = async (plugin, storage, t) => {
  if ((await plugin.checkPermissions()).display !== 'granted') return false;
  const exact = (await plugin.checkExactNotificationSetting()).exact_alarm === 'granted';
  await plugin.createChannel({ id: CHANNEL_ID, name: t('reminders.title'), importance: 4 });
  await plugin.cancel({ notifications: REMINDERS.map((r) => ({ id: r.number })) });
  const notifications = buildNotifications(loadReminders(storage), t, exact);
  if (notifications.length) await plugin.schedule({ notifications });
  return true;
};

let queue = Promise.resolve();

// Makes the phone's schedule match the saved settings. Runs one at a time, so
// quick changes cannot overlap. Resolves to false when notifications are not allowed.
export const syncReminders = (plugin, storage, t) => {
  const run = queue.then(() => replaceAll(plugin, storage, t));
  queue = run.catch(() => {});
  return run;
};

// Asks for permission the first time the app opens, and never again by itself.
export const askOnce = async (plugin, storage) => {
  if (storage.getItem(ASKED_KEY)) return;
  storage.setItem(ASKED_KEY, '1');
  if ((await plugin.checkPermissions()).display !== 'granted') await plugin.requestPermissions();
};

// The page a tapped reminder opens; only known pages are accepted. Calendar
// events open on their day, verses and hadith on their text, a prayer to record
// on its question, and the countdown's adhkar button on the adhkar.
export const pathForReminder = (event) => {
  const { path, date, item, record, section } = event?.notification?.extra || {};
  if (path === '/calendar') return /^\d{4}-\d{2}-\d{2}$/.test(date) ? `/calendar?date=${date}` : path;
  if (path === VERSES_PATH) return parseItem(item) ? `${path}?item=${item}` : path;
  if (path === '/islamic' && prayerToRecord(new Map([['record', record], ['date', date]]))) return `${path}?record=${record}&date=${date}`;
  if (path === '/islamic' && section === 'adhkar') return `${path}#adhkar`;
  return REMINDERS.find((r) => r.path === path)?.path || '/dashboard';
};
