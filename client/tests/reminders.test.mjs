import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { REMINDERS, STORAGE_KEY, loadReminders, saveReminders, buildNotifications, syncReminders, askOnce, pathForReminder } from '../src/utils/reminders.js';
import { getTranslation, translations } from '../src/i18n/index.js';

const t = (key) => key;
const memory = (initial = {}) => {
  const data = { ...initial };
  return { getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = v; } };
};
const fakePlugin = ({ display = 'granted', exact = 'granted' } = {}) => {
  const p = { pending: new Map(), asked: 0 };
  return Object.assign(p, {
    checkPermissions: async () => ({ display }),
    requestPermissions: async () => { p.asked += 1; },
    checkExactNotificationSetting: async () => ({ exact_alarm: exact }),
    createChannel: async () => {},
    cancel: async ({ notifications }) => notifications.forEach((n) => p.pending.delete(n.id)),
    schedule: async ({ notifications }) => notifications.forEach((n) => p.pending.set(n.id, n)),
  });
};

test('by default only the daily reminder is on', () => {
  const on = Object.entries(loadReminders(memory())).filter(([, s]) => s.on);
  assert.deepEqual(on, [['daily', { on: true, time: '21:00' }]]);
});

test('each item keeps its own time; damaged settings fall back to the defaults', () => {
  const storage = memory();
  const settings = loadReminders(storage);
  settings.study = { on: true, time: '06:05' };
  settings.money = { on: true, time: '25:99' };
  saveReminders(storage, settings);
  assert.deepEqual(loadReminders(storage).study, { on: true, time: '06:05' });
  assert.equal(loadReminders(storage).money.time, '20:45');
  assert.equal(loadReminders(memory({ [STORAGE_KEY]: '{oops' })).daily.on, true);

  const study = buildNotifications(loadReminders(storage), t, true).find((n) => n.extra.path === '/study');
  assert.deepEqual(study.schedule.on, { hour: 6, minute: 5, second: 0 });
});

test('syncing removes reminders that were turned off', async () => {
  const plugin = fakePlugin();
  const storage = memory();
  const settings = loadReminders(storage);
  settings.habits.on = true;
  saveReminders(storage, settings);
  assert.equal(await syncReminders(plugin, storage, t), true);
  assert.deepEqual([...plugin.pending.keys()], [1001, 1005]);
  settings.daily.on = false;
  settings.habits.on = false;
  saveReminders(storage, settings);
  await syncReminders(plugin, storage, t);
  assert.equal(plugin.pending.size, 0);
});

test('nothing is scheduled without permission, and exact alarms are only used when allowed', async () => {
  const blocked = fakePlugin({ display: 'denied' });
  assert.equal(await syncReminders(blocked, memory(), t), false);
  assert.equal(blocked.pending.size, 0);
  const inexact = fakePlugin({ exact: 'denied' });
  await syncReminders(inexact, memory(), t);
  assert.equal(inexact.pending.get(1001).isExactNotification, false);
});

test('the app asks for permission only once', async () => {
  const plugin = fakePlugin({ display: 'prompt' });
  const storage = memory();
  await askOnce(plugin, storage);
  await askOnce(plugin, storage);
  assert.equal(plugin.asked, 1);
});

test('a tapped reminder opens its page, and only known pages', () => {
  assert.equal(pathForReminder({ notification: { extra: { path: '/study' } } }), '/study');
  assert.equal(pathForReminder({ notification: { extra: { path: 'https://example.com' } } }), '/dashboard');
  assert.equal(pathForReminder(undefined), '/dashboard');
  assert.equal(pathForReminder({ notification: { extra: { path: '/calendar', date: '2026-12-24' } } }), '/calendar?date=2026-12-24');
  assert.equal(pathForReminder({ notification: { extra: { path: '/calendar', date: '&new=1' } } }), '/calendar');
});

test('IDs are unique, pages exist and every text is translated', () => {
  assert.equal(new Set(REMINDERS.map((r) => r.number)).size, REMINDERS.length);
  const app = readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8');
  for (const r of REMINDERS) {
    assert.ok(app.includes(`path="${r.path}"`), r.path);
    for (const lang of Object.keys(translations)) {
      const [group, key] = r.labelKey.split('.');
      assert.ok(translations[lang][group][key], `${lang} ${r.labelKey}`);
      assert.ok(translations[lang].reminders.body[r.id], `${lang} body ${r.id}`);
      assert.notEqual(getTranslation(lang, `reminders.body.${r.id}`), `reminders.body.${r.id}`);
    }
  }
});
