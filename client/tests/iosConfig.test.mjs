// Guards the iOS identity, icon and security settings, and the iOS notification rules.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { IOS_EVENT_LIMIT, notificationsFor } from '../src/utils/phoneNotifications.js';
import { REMINDERS, syncReminders } from '../src/utils/reminders.js';
import { syncEventReminders } from '../src/utils/eventReminders.js';

const url = (path) => new URL(`../ios/App/${path}`, import.meta.url);
const plist = readFileSync(url('App/Info.plist'), 'utf8');
const project = readFileSync(url('App.xcodeproj/project.pbxproj'), 'utf8');
const t = (key) => key;

test('app identity matches the approved values', () => {
  assert.match(plist, /<key>CFBundleDisplayName<\/key>\s*<string>Life OS<\/string>/);
  // iOS shows this one when it asks to open Google's sign-in page.
  assert.match(plist, /<key>CFBundleName<\/key>\s*<string>Life OS<\/string>/);
  const ids = [...project.matchAll(/PRODUCT_BUNDLE_IDENTIFIER = ([^;]+);/g)].map((m) => m[1]);
  const [app, widget] = ['com.msabbirhossen.lifeos', 'com.msabbirhossen.lifeos.widget'];
  assert.deepEqual(ids, [app, app, widget, widget]);
});

test('the app and its widget share data through the same app group', () => {
  const group = 'group.com.msabbirhossen.lifeos';
  for (const file of ['App/App.entitlements', 'LifeWidget/LifeWidget.entitlements', 'App/WidgetPlugin.swift', 'LifeWidget/LifeWidget.swift']) {
    assert.ok(readFileSync(url(file), 'utf8').includes(group), file);
  }
});

test('Google sign-in returns to the app: the URL scheme is the reversed iOS client ID', () => {
  const id = plist.match(/<key>GIDClientID<\/key>\s*<string>([\w-]+)\.apps\.googleusercontent\.com<\/string>/)?.[1];
  assert.ok(id, 'GIDClientID is missing');
  assert.ok(plist.includes(`<string>com.googleusercontent.apps.${id}</string>`));
});

test('insecure connections stay off', () => {
  assert.doesNotMatch(plist, /NSAllowsArbitraryLoads/);
});

test('the camera has a reason text, as iOS closes the app without one', () => {
  assert.match(plist, /<key>NSCameraUsageDescription<\/key>\s*<string>[^<]+<\/string>/);
});

test('Life OS is offered for event files, which it gets as its own copy', () => {
  assert.match(plist, /com\.apple\.ical\.ics/);
  assert.match(plist, /<key>LSSupportsOpeningDocumentsInPlace<\/key>\s*<false\/>/);
});

test('the page shrinks above the keyboard, so buttons under a form stay reachable', () => {
  const app = readFileSync(url('App/App.swift'), 'utf8');
  const config = JSON.parse(readFileSync(new URL('../capacitor.config.json', import.meta.url), 'utf8'));
  assert.match(app, /\.ignoresSafeArea\(\.container\)/);
  assert.equal(config.plugins.Keyboard.resize, 'none');
});

test('every image the asset catalog names exists, and the icon is an opaque 1024px PNG', () => {
  for (const set of ['AppIcon.appiconset', 'Splash.imageset']) {
    const { images } = JSON.parse(readFileSync(url(`App/Assets.xcassets/${set}/Contents.json`), 'utf8'));
    for (const { filename } of images) assert.ok(existsSync(url(`App/Assets.xcassets/${set}/${filename}`)), filename);
  }
  const icon = readFileSync(url('App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png'));
  assert.equal(icon.readUInt32BE(16), 1024);
  assert.equal(icon[25], 2, 'App Store icons may not have an alpha channel');
});

// Rejects the same calls as the real plugin does on iOS.
const iosPlugin = () => {
  const pending = new Map();
  const unimplemented = async () => { throw Object.assign(new Error('not implemented'), { code: 'UNIMPLEMENTED' }); };
  return {
    pending,
    checkPermissions: async () => ({ display: 'granted' }),
    getPending: async () => ({ notifications: [...pending.values()] }),
    cancel: async ({ notifications }) => notifications.forEach((n) => pending.delete(n.id)),
    schedule: async ({ notifications }) => notifications.forEach((n) => pending.set(n.id, n)),
    checkExactNotificationSetting: unimplemented,
    createChannel: unimplemented,
  };
};

test('reminders are scheduled on iOS and stay within its limit of 64', async () => {
  const plugin = iosPlugin();
  const phone = notificationsFor(plugin, 'ios');
  const storage = { getItem: () => JSON.stringify(Object.fromEntries(REMINDERS.map((r) => [r.id, { on: true }]))) };
  assert.equal(await syncReminders(phone, storage, t), true);

  const year = new Date().getFullYear();
  const event = {
    title: 'Class', allDay: false, startDate: `${year - 1}-01-01`, endDate: `${year - 1}-01-01`, startTime: '09:00', endTime: '10:00',
    repeat: 'daily', repeatDays: [], repeatUntil: '', skipDates: [], reminderMinutes: 0,
  };
  assert.equal(await syncEventReminders(phone, [event, event], 'en', t, IOS_EVENT_LIMIT), true);
  assert.equal(plugin.pending.size, REMINDERS.length + IOS_EVENT_LIMIT);
  assert.ok(plugin.pending.size <= 64);
});

test('Android keeps using the plugin directly', () => {
  const plugin = {};
  assert.equal(notificationsFor(plugin, 'android'), plugin);
});
