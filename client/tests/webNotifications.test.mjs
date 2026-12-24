import assert from 'node:assert/strict';
import test from 'node:test';
import { createWebNotifications, supportsWebNotifications } from '../src/utils/webNotifications.js';

const browser = (start) => {
  const shown = [];
  let now = start.getTime();
  let tick = () => {};
  class Notification {
    static permission = 'granted';
    constructor(title, options) { Object.assign(this, { title, ...options }); shown.push(this); }
    close() {}
  }
  const win = { Notification, isSecureContext: true, navigator: { userAgent: 'Macintosh' }, focus() {}, setInterval: (fn) => { tick = fn; return 1; } };
  return { win, shown, plugin: createWebNotifications(win, { now: () => now }), at: (date) => { now = date.getTime(); tick(); } };
};
const day = (h, m = 0, d = 24) => new Date(2026, 11, d, h, m);

test('a scheduled notification shows once, when due, and opens its page', async () => {
  const { plugin, shown, at } = browser(day(14));
  let opened;
  await plugin.addListener('localNotificationActionPerformed', (e) => { opened = e.notification.extra.path; });
  await plugin.schedule({ notifications: [{ id: 1, title: 'Asr', body: 'Now', schedule: { at: day(14, 51) }, extra: { path: '/islamic' } }] });
  at(day(14, 50));
  assert.equal(shown.length, 0);
  at(day(14, 51));
  at(day(14, 52));
  assert.equal(shown.length, 1);
  shown[0].onclick();
  assert.equal(opened, '/islamic');
  assert.deepEqual((await plugin.getPending()).notifications, []);
});

test('a daily reminder repeats, also after a day asleep', async () => {
  const { plugin, shown, at } = browser(day(22));
  await plugin.schedule({ notifications: [{ id: 1, title: 'Daily', schedule: { on: { hour: 21, minute: 0 } } }] });
  at(day(22, 5));
  assert.equal(shown.length, 0);
  at(day(21, 0, 25));
  assert.equal(shown.length, 1);
  at(day(9, 0, 27)); // Hours late: not shown.
  assert.equal(shown.length, 1);
  at(day(21, 1, 27));
  assert.equal(shown.length, 2);
});

test('cancelling shows one that is already due and removes the rest', async () => {
  let now = day(14).getTime();
  const { win, shown } = browser(day(14));
  const plugin = createWebNotifications({ ...win, setInterval: () => 1 }, { now: () => now });
  const notifications = [1, 2].map((id) => ({ id, title: `n${id}`, schedule: { at: day(14, id * 10) } }));
  await plugin.schedule({ notifications });
  now = day(14, 10).getTime();
  await plugin.cancel({ notifications });
  assert.deepEqual(shown.map((n) => n.title), ['n1']);
  assert.deepEqual((await plugin.getPending()).notifications, []);
});

test('nothing shows without permission, and phone browsers are left out', async () => {
  const { win, plugin, shown, at } = browser(day(14));
  win.Notification.permission = 'denied';
  await plugin.schedule({ notifications: [{ id: 1, title: 'Asr', schedule: { at: day(14, 51) } }] });
  at(day(14, 51));
  assert.equal(shown.length, 0);
  assert.equal(supportsWebNotifications(win), true);
  assert.equal(supportsWebNotifications({ ...win, navigator: { userAgent: 'Linux; Android 15' } }), false);
  assert.equal(supportsWebNotifications({ ...win, Notification: undefined }), false);
});
