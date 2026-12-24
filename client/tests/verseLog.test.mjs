import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { getTranslation } from '../src/i18n/index.js';
import { syncPhone } from '../src/utils/phoneSync.js';
import { addRead, loadLog, logEntryFor, logFor, removeRead, sendReads, titleOf } from '../src/utils/verseLog.js';
import { VERSES_KEY, loadItem } from '../src/utils/verses.js';

const t = (lang) => (key) => getTranslation(lang, key);
const store = () => {
  const map = new Map();
  return { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, v) };
};
const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const load = async (source, n) => JSON.parse(read(`public/verses/${source}/${n}.json`));
const NOON = new Date(2026, 11, 24, 12).getTime();
const fakeApi = () => {
  const calls = [];
  return {
    calls,
    post: async (path, body) => {
      calls.push(['post', path, body]);
      return { data: { _id: `id${calls.length}` } };
    },
    delete: async (path) => calls.push(['delete', path]),
  };
};

test('a text is logged once a day, newest first, and nonsense is ignored', async () => {
  const storage = store();
  assert.equal(await addRead(storage, { item: 'quran-261', at: NOON }, load), true);
  assert.equal(await addRead(storage, { item: 'quran-261', at: NOON + 60000 }, load), false);
  assert.equal(await addRead(storage, { item: 'quran-261', at: NOON + 86400000 }, load), true);
  assert.equal(await addRead(storage, { item: 'quran-99999', at: NOON }, load), false);
  assert.equal(await addRead(storage, { item: 'quran-1' }, load), false);
  const log = loadLog(storage);
  assert.deepEqual(log.map((e) => e.at), [NOON + 86400000, NOON]);
  assert.equal(titleOf(log[0], 'en', t('en')), 'Quran 2:255 · Al-Baqarah');
  removeRead(storage, log[0]);
  assert.equal(loadLog(storage).length, 1);
});

test('the Quran and hadith logs get a verse as one ayah and a hadith with its reference', async () => {
  const verse = await loadItem('quran-261', load);
  assert.deepEqual(logEntryFor({ item: 'quran-261', at: NOON }, verse, 'en', t('en')), {
    date: '2026-12-24', surahName: 'Al-Baqarah 2:255', pagesRead: 0, ayatsRead: 1,
  });
  for (const lang of ['en', 'bn', 'ar']) {
    const entry = logEntryFor({ item: 'muslim-0', at: NOON }, await loadItem('muslim-0', load), lang, t(lang));
    assert.ok(entry.text && entry.reference && !/undefined/.test(JSON.stringify(entry)));
  }
});

test('reads are sent once, oldest first; after a failure the rest goes next time', async () => {
  const storage = store();
  await addRead(storage, { item: 'quran-0', at: NOON }, load); // Before signing in.
  await addRead(storage, { item: 'bukhari-0', at: NOON + 1, user: 'a' }, load);
  await addRead(storage, { item: 'muslim-0', at: NOON + 2, user: 'b' }, load);
  const api = fakeApi();
  const options = { storage, user: 'a', api, language: 'en', t: t('en'), load };
  const post = api.post;
  api.post = async (path, body) => {
    if (path.endsWith('hadith')) throw new Error('offline');
    return post(path, body);
  };
  await assert.rejects(sendReads(options), /offline/);
  api.post = post;
  await Promise.all([sendReads(options), sendReads(options)]);
  assert.deepEqual(api.calls.map((c) => c[1]), ['/islamic/quran', '/islamic/hadith']);
  assert.deepEqual(logFor(storage, 'a').map((e) => [e.item, Boolean(e.id)]), [['bukhari-0', true], ['quran-0', true]]);
  // Someone else on this device does not see them.
  assert.deepEqual(logFor(storage, 'b').map((e) => e.item), ['muslim-0']);
});

test('a read taken back while it is being sent does not stay on the server', async () => {
  const storage = store();
  await addRead(storage, { item: 'quran-0', at: NOON, user: 'a' }, load);
  const api = fakeApi();
  const post = api.post;
  api.post = async (...args) => {
    removeRead(storage, loadLog(storage)[0]);
    return post(...args);
  };
  await sendReads({ storage, user: 'a', api, language: 'en', t: t('en'), load });
  assert.deepEqual(api.calls.at(-1), ['delete', '/islamic/quran/id1']);
  assert.equal(loadLog(storage).length, 0);
});

test('Android gets its own notifications, iOS the button; turning them off removes them', async () => {
  const storage = store();
  const scheduled = [];
  const types = [];
  const alarms = [];
  const plugin = {
    checkPermissions: async () => ({ display: 'granted' }),
    getPending: async () => ({ notifications: [] }),
    cancel: async () => {},
    createChannel: async () => {},
    registerActionTypes: async (o) => types.push(o),
    checkExactNotificationSetting: async () => ({ exact_alarm: 'granted' }),
    schedule: async ({ notifications }) => scheduled.push(...notifications),
  };
  const errors = [];
  const sync = (platform) => syncPhone({
    plugin, platform, storage, events: [], today: '2026-12-24', language: 'en', rtl: false, t: t('en'), loadVerses: load,
    verseAlarms: platform === 'android' ? { schedule: async (o) => alarms.push(o) } : null, onError: (part, err) => errors.push(part, err),
  });
  await sync('android');
  assert.equal(scheduled.length, 0);
  assert.equal(alarms[0].read, 'Mark as read');
  assert.ok(alarms[0].notifications.length > 12);
  for (const n of alarms[0].notifications) assert.ok(n.at > Date.now() && n.title && n.body && n.largeBody && n.item);
  await sync('ios');
  assert.equal(types[0].types[0].actions[0].id, 'read');
  assert.ok(scheduled.length && scheduled.every((n) => n.actionTypeId === types[0].types[0].id));
  storage.setItem(VERSES_KEY, JSON.stringify({ on: false }));
  await sync('android');
  assert.deepEqual(alarms.at(-1).notifications, []);
  assert.deepEqual(errors, []);
});

test('the native parts use the same names as the app', () => {
  const java = read('android/app/src/main/java/com/msabbirhossen/lifeos/VerseReminders.java');
  const plugin = read('node_modules/@capacitor/local-notifications/android/src/main/kotlin/com/capacitorjs/plugins/localnotifications/LocalNotificationManager.kt');
  // Private to the plugin: a plugin update could change them.
  for (const [, name] of java.matchAll(/putExtra\("(Local\w+)"/g)) assert.ok(plugin.includes(`"${name}"`), name);
  assert.equal([...java.matchAll(/putExtra\("(Local\w+)"/g)].length, 3);
  const manifest = read('android/app/src/main/AndroidManifest.xml');
  assert.match(manifest, /android:name="\.VerseReminders"\s+android:exported="false"/);
  assert.match(read('ios/App/App/Verses.swift'), /actionIdentifier == "read"/);
});
