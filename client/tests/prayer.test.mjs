import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hijriDay, formatHijriMonths } from '../src/utils/hijri.js';
import { CITIES } from '../src/config/cities.js';
import { METHODS, PRAYER_KEY, TIMES, clockPrayer, dateIn, defaultMethod, forbiddenTimes, loadPrayerSettings, nextPrayer, prayerTimesOn } from '../src/utils/prayerTimes.js';
import { buildPrayerNotifications, buildPrayerQuestions } from '../src/utils/prayerNotifications.js';
import { loadLogged, markLogged, saveLogged } from '../src/utils/prayerLog.js';
import { buildWidgetData, eventReminders } from '../src/utils/widgetData.js';
import { syncPhone } from '../src/utils/phoneSync.js';
import { notificationsFor } from '../src/utils/phoneNotifications.js';
import { REMINDERS, loadReminders, pathForReminder } from '../src/utils/reminders.js';
import { getTranslation } from '../src/i18n/index.js';

const t = (key) => getTranslation('en', key);
const store = (data = {}) => {
  const map = new Map(Object.entries(data));
  return { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, v) };
};
const settings = (patch) => loadPrayerSettings(store({ [PRAYER_KEY]: JSON.stringify(patch) }), 'Asia/Riyadh');
const clock = (at, timeZone) => new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone }).format(at);
const minutes = (hhmm) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3));

test('Hijri days and months for the calendar', () => {
  assert.deepEqual(hijriDay('2026-12-23', 'en'), { label: '14', monthName: 'Rajab', isFirst: false });
  assert.equal(hijriDay('2026-12-10', 'en').isFirst, true);
  assert.equal(formatHijriMonths('2026-12-01', '2026-12-31', 'en'), 'Jumada II – Rajab 1448');
  assert.equal(formatHijriMonths('2026-12-20', '2026-12-26', 'en'), 'Rajab 1448');
  assert.match(formatHijriMonths('2026-06-01', '2026-06-30', 'en'), /^Dhuʻl-Hijjah 1447 – Muharram 1448$/);
});

test('every city has prayer times in order, within its own day, in every method', () => {
  for (const city of CITIES) {
    for (const method of METHODS) {
      for (const date of ['2026-06-21', '2026-12-21']) {
        const times = prayerTimesOn(date, settings({ city: city.id, method }));
        const list = TIMES.map((id) => times[id].getTime());
        assert.ok(list.every(Number.isFinite), `${city.id} ${method}`);
        assert.deepEqual([...list].sort((a, b) => a - b), list, `${city.id} ${method} ${date}`);
        assert.equal(dateIn(times.dhuhr, city.timeZone), date);
        const noon = minutes(clock(times.dhuhr, city.timeZone));
        assert.ok(noon > 11 * 60 && noon < 14 * 60, `${city.id}: Dhuhr at ${noon} minutes`);
      }
    }
  }
});

test('Umm al-Qura: Isha is 90 minutes after Maghrib, two hours in Ramadan', () => {
  const gap = (date) => {
    const { maghrib, isha } = prayerTimesOn(date, settings({ city: 'riyadh' }));
    return (isha - maghrib) / 60000;
  };
  assert.equal(gap('2026-12-24'), 90);
  assert.equal(gap('2027-02-18'), 120);
});

test('countries use their usual method, and Hanafi Asr is later', () => {
  assert.equal(defaultMethod(CITIES.find((c) => c.id === 'dhaka')), 'Karachi');
  const dhaka = (asr) => prayerTimesOn('2026-12-24', settings({ city: 'dhaka', asr })).asr;
  assert.deepEqual(dhaka(''), dhaka('hanafi'));
  assert.ok(dhaka('hanafi') > dhaka('standard'));
});

test('settings suggest a city by time zone but never notify by themselves', () => {
  const fresh = loadPrayerSettings(store(), 'Asia/Riyadh');
  assert.equal(fresh.city, 'madinah');
  assert.equal(fresh.clock, 'current');
  assert.equal(fresh.countdown, true);
  assert.equal(loadPrayerSettings(store({ [PRAYER_KEY]: '{"countdown":false}' }), 'Asia/Riyadh').countdown, false);
  assert.equal(loadPrayerSettings(store(), 'Asia/Dhaka').city, 'dhaka');
  assert.equal(fresh.notify, false);
  assert.equal(loadPrayerSettings(store(), 'Pacific/Fiji').city, 'madinah');
  assert.equal(loadPrayerSettings(store({ [PRAYER_KEY]: '{broken' }), 'Asia/Dhaka').city, 'dhaka');
});

test('the next prayer after Isha is tomorrow\'s Fajr', () => {
  const s = settings({ city: 'riyadh' });
  const { isha } = prayerTimesOn('2026-12-24', s);
  const next = nextPrayer(new Date(isha.getTime() + 1000), s);
  assert.equal(next.id, 'fajr');
  assert.equal(next.date, '2026-12-25');
  assert.equal(nextPrayer(new Date(), settings({ city: '' }).city ? { ...s, city: '' } : s), null);
});

test('notifications come at the chosen time, skip muted prayers and open the prayer page', () => {
  const s = settings({ city: 'riyadh', notify: true, before: 10, muted: ['dhuhr'] });
  const now = new Date('2026-12-24T00:00:00+03:00');
  const list = buildPrayerNotifications(s, now, 'en', t, true, 2);
  assert.equal(list.length, 8);
  assert.equal(new Set(list.map((n) => n.id)).size, 8);
  assert.equal(prayerTimesOn('2026-12-24', s).fajr - list[0].schedule.at, 600000);
  assert.match(list[0].body, /^Fajr is at \d+:\d\d\sAM in Riyadh\.$/);
  assert.match(list[7].body, /Open Life OS/);
  assert.equal(pathForReminder({ notification: list[0] }), '/islamic');
  assert.deepEqual(buildPrayerNotifications({ ...s, notify: false }, now, 'en', t, true), []);
});

test('30 minutes after a prayer starts, the device asks to record it, unless it is recorded', () => {
  const s = settings({ city: 'riyadh', notify: true, before: 10, muted: ['dhuhr'] });
  const now = new Date('2026-12-24T14:55:00+03:00'); // Asr started at 14:51.
  const list = buildPrayerQuestions(s, now, t, true);
  assert.equal(list[0].title, 'Did you pray Asr?');
  assert.equal(list[0].schedule.at - prayerTimesOn('2026-12-24', s).asr, 30 * 60000);
  assert.equal(pathForReminder({ notification: list[0] }), '/islamic?record=asr&date=2026-12-24');
  assert.ok(list.every((n) => n.extra.record !== 'dhuhr'));
  const logged = buildPrayerQuestions(s, now, t, true, { '2026-12-24': ['asr'] });
  assert.equal(logged[0].title, 'Did you pray Maghrib?');
  assert.equal(logged[3].title, 'Did you pray Asr?', 'the next day it asks again');
  assert.deepEqual(buildPrayerQuestions({ ...s, ask: false }, now, t, true), []);
  assert.deepEqual(buildPrayerQuestions({ ...s, notify: false }, now, t, true), []);
  assert.equal(pathForReminder({ notification: { extra: { path: '/islamic', record: 'x', date: '2026-12-24' } } }), '/islamic');
  // The countdown notification's button.
  assert.equal(pathForReminder({ notification: { extra: { path: '/islamic', section: 'adhkar' } } }), '/islamic#adhkar');
});

test('the clock shows the time left for the current prayer, or until the next one', () => {
  const shown = (iso, city, timeZone) => {
    const s = clockPrayer(new Date(iso), settings({ city }));
    return [s.id, s.date, s.isNow, clock(s.until, timeZone)];
  };
  const riyadh = (time) => shown(`2026-12-27T${time}+03:00`, 'riyadh', 'Asia/Riyadh');
  assert.deepEqual(riyadh('05:30:00'), ['fajr', '2026-12-27', true, '06:36']);
  assert.deepEqual(riyadh('10:00:00'), ['dhuhr', '2026-12-27', false, '11:54']);
  assert.deepEqual(riyadh('12:00:00'), ['dhuhr', '2026-12-27', true, '14:53']);
  assert.deepEqual(riyadh('14:53:00'), ['asr', '2026-12-27', true, '17:13']);
  assert.deepEqual(riyadh('17:20:00'), ['maghrib', '2026-12-27', true, '18:43']);
  assert.deepEqual(riyadh('19:00:00').slice(0, 3), ['isha', '2026-12-27', true]);
  assert.deepEqual(riyadh('23:50:00').slice(0, 3), ['fajr', '2026-12-28', false]);
  const next = clockPrayer(new Date('2026-12-27T12:00:00+03:00'), settings({ city: 'riyadh', clock: 'next' }));
  assert.deepEqual([next.id, next.isNow, clock(next.until, 'Asia/Riyadh')], ['asr', false, '14:53']);
  // In a London summer Isha lasts past 12 am.
  assert.deepEqual(shown('2026-06-22T00:01:00+01:00', 'london', 'Europe/London').slice(0, 3), ['isha', '2026-06-21', true]);
  assert.equal(clockPrayer(new Date(), { ...settings({}), city: '' }), null);
});

test('forbidden times follow the city and the day', () => {
  const show = (date, patch, timeZone) => forbiddenTimes(date, settings(patch)).map(({ from, to }) => `${clock(from, timeZone)}-${clock(to, timeZone)}`);
  assert.deepEqual(show('2026-12-27', { city: 'riyadh' }, 'Asia/Riyadh'), ['06:36-06:51', '11:44-11:54', '16:58-17:13']);
  assert.deepEqual(show('2026-12-27', { city: 'dhaka' }, 'Asia/Dhaka'), ['06:39-06:54', '11:50-12:00', '17:05-17:20']);
  assert.deepEqual(show('2026-06-21', { city: 'london' }, 'Europe/London'), ['04:43-04:58', '12:57-13:07', '21:07-21:25']);
  assert.deepEqual(forbiddenTimes('2026-12-27', { ...settings({}), city: '' }), []);
  for (const city of CITIES) {
    for (const date of ['2026-06-21', '2026-12-21']) {
      const s = settings({ city: city.id });
      const { sunrise, dhuhr, asr, maghrib } = prayerTimesOn(date, s);
      const [rise, zenith, set] = forbiddenTimes(date, s);
      assert.ok(rise.from === sunrise.getTime() && rise.to < zenith.from && zenith.to === dhuhr.getTime(), `${city.id} ${date}`);
      assert.ok(set.from > asr.getTime() && set.to === maghrib.getTime(), `${city.id} ${date}`);
    }
  }
});

test('a late Isha is still asked about after midnight', () => {
  const s = settings({ city: 'london', notify: true });
  const { isha } = prayerTimesOn('2026-06-21', s);
  const [first] = buildPrayerQuestions(s, new Date(isha.getTime() + 25 * 60000), t, true);
  assert.deepEqual([first.extra.record, first.extra.date], ['isha', '2026-06-21']);
});

test('recorded prayers are remembered for a few days, and pending is not recorded', () => {
  const storage = store();
  saveLogged(storage, '2026-12-23', [{ salah: 'Fajr', status: 'late' }, { salah: 'Asr', status: 'pending' }]);
  assert.deepEqual(loadLogged(storage), { '2026-12-23': ['fajr'] });
  markLogged(storage, '2026-12-23', 'Asr', 'onTime');
  markLogged(storage, '2026-12-23', 'Fajr', 'pending');
  assert.deepEqual(loadLogged(storage)['2026-12-23'], ['asr']);
  ['24', '25', '26'].forEach((d) => markLogged(storage, `2026-12-${d}`, 'Isha', 'missed'));
  assert.deepEqual(Object.keys(loadLogged(storage)).sort(), ['2026-12-24', '2026-12-25', '2026-12-26']);
});

const EVENT = {
  title: 'Class', allDay: false, startDate: '2026-12-01', endDate: '2026-12-01', startTime: '09:00', endTime: '10:00',
  repeat: 'daily', repeatDays: [], repeatUntil: '', skipDates: [], reminderMinutes: 0,
};

test('the widget gets Hijri dates, prayers and upcoming reminders in order', () => {
  const events = eventReminders([EVENT, { ...EVENT, title: 'Quiet', reminderMinutes: null }], '2026-12-24', 'en', t);
  assert.ok(events.every((e) => e.title === 'Class'));
  const data = buildWidgetData({ prayer: settings({ city: 'riyadh' }), daily: loadReminders(store()), events, today: '2026-12-24', language: 'en', rtl: false, t });
  const today = data.days.find((d) => d.date === '2026-12-24');
  assert.equal(today.hijri, 'Rajab 15, 1448');
  assert.equal(today.prayers.length, 5);
  const [fajr, , asr, maghrib, isha] = today.arcs;
  assert.equal(asr.from, today.prayers[2].at);
  assert.equal(asr.to, maghrib.from);
  assert.equal(clock(fajr.to, 'Asia/Riyadh'), '06:35');
  assert.equal(clock(isha.to, 'Asia/Riyadh'), '23:11');
  assert.equal(today.forbidden.length, 3);
  assert.equal(data.countdown, true);
  assert.equal(today.forbidden[0].from, fajr.to);
  assert.equal(data.reminders[0].title, 'Class');
  assert.equal(data.reminders[1].title, 'Daily reminder');
  for (const label of Object.values(data.labels)) assert.doesNotMatch(label, /^\w+\.\w+$/);
});

const phonePlugin = () => {
  const pending = new Map();
  const seen = { most: 0 };
  return {
    pending,
    seen,
    checkPermissions: async () => ({ display: 'granted' }),
    getPending: async () => ({ notifications: [...pending.values()] }),
    cancel: async ({ notifications }) => notifications.forEach((n) => pending.delete(n.id)),
    schedule: async ({ notifications }) => {
      notifications.forEach((n) => pending.set(n.id, n));
      seen.most = Math.max(seen.most, pending.size);
    },
  };
};

test('iOS never holds more than its limit of 64, also when prayers are switched on offline', async () => {
  const plugin = phonePlugin();
  REMINDERS.forEach((r) => plugin.pending.set(r.number, { id: r.number }));
  // Verses are off here; tests/verses.test.mjs covers them all together.
  const storage = store({ [PRAYER_KEY]: JSON.stringify({ city: 'riyadh' }), lifeos_verses: JSON.stringify({ on: false }) });
  const widgets = [];
  const errors = [];
  const today = dateIn(new Date(), 'Asia/Riyadh');
  const sync = (events) => syncPhone({
    plugin: notificationsFor(plugin, 'ios'), platform: 'ios', storage, events, today, language: 'en', rtl: false, t,
    updateWidget: async (d) => widgets.push(d), onError: (_, err) => errors.push(err),
  });
  const prayers = () => [...plugin.pending.keys()].filter((id) => id >= 30000).length;

  await sync([EVENT]);
  assert.equal(plugin.pending.size, 62);
  assert.equal(prayers(), 0);

  storage.setItem(PRAYER_KEY, JSON.stringify({ city: 'riyadh', notify: true }));
  await sync(null);
  assert.ok(prayers() >= 30);
  assert.equal([...plugin.pending.keys()].filter((id) => id >= 31000).length, 10);
  assert.ok(widgets[1].reminders.some((r) => r.title === 'Class'), 'offline keeps the events in the widget');

  await sync([EVENT]);
  await sync([]);
  assert.ok(!widgets[3].reminders.some((r) => r.title === 'Class'), 'signing out clears the events');
  assert.ok(plugin.seen.most <= 64, `${plugin.seen.most} at once`);
  assert.deepEqual(errors, []);
});

test('every language has every prayer text', () => {
  const keys = (o, p) => Object.entries(o).flatMap(([k, v]) => (typeof v === 'string' ? [`${p}.${k}`] : keys(v, `${p}.${k}`)));
  return import('../src/i18n/index.js').then(({ translations }) => {
    const en = keys(translations.en.prayer, 'prayer');
    for (const lang of ['bn', 'ar']) assert.deepEqual(keys(translations[lang].prayer, 'prayer'), en);
  });
});
