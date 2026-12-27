import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { getTranslation } from '../src/i18n/index.js';
import { markPreference, syncPreferences } from '../src/utils/preferences.js';
import { ACTIVE_DELAY, IDLE_DELAY, createSyncState, nextDelay } from '../src/utils/syncState.js';
import { addRead, loadLog, logFor, receiveReads, removeRead, sendReads } from '../src/utils/verseLog.js';

const store = (initial = {}) => {
  const map = new Map(Object.entries(initial));
  return { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, String(v)) };
};

test('only changes made on another device ask for a refresh', () => {
  const state = createSyncState();
  assert.equal(state.seen(5), false); // The first answer: the pages have just loaded.
  assert.equal(state.seen(5), false);
  assert.equal(state.seen(6), true);
  assert.equal(state.seen(6), false);
  // Made here, answered in any order.
  state.started();
  state.started();
  assert.equal(state.seen(7), false); // Can't be told yet.
  state.finished(8);
  state.finished(7);
  assert.equal(state.seen(8), false);
  // Another device's change (9) and then one made here (10).
  state.started();
  state.finished(10);
  assert.equal(state.seen(10), true);
  assert.equal(state.seen(9), false); // A late answer.
  assert.equal(state.seen(10), false);
  // A failed change and a server without sync.
  state.started();
  state.finished();
  state.finished(NaN);
  assert.equal(state.seen(undefined), false);
  assert.equal(state.seen(11), true);
});

test('it asks less often when nobody is there, the network is down or the server is old', () => {
  assert.equal(nextDelay({ idleFor: 1000 }), ACTIVE_DELAY);
  assert.equal(nextDelay({ idleFor: 600000 }), IDLE_DELAY);
  assert.ok(nextDelay({ failures: 1 }) < nextDelay({ failures: 3 }));
  assert.equal(nextDelay({ failures: 50 }), 60000);
  assert.equal(nextDelay({ failures: 1, missing: true }), 300000);
});

// The part of the server these need, shared by the devices of one account.
const accountServer = () => {
  let settings = {};
  const reads = new Map();
  const missing = () => Object.assign(new Error('404'), { response: { status: 404 } });
  return {
    get: async (path) => ({
      data: structuredClone(path === '/sync/preferences' ? settings : [...reads].filter(([, e]) => e.verseItem).map(([id, e]) => ({ id, item: e.verseItem, at: e.readAt }))),
    }),
    patch: async (_, body) => {
      settings = { ...settings, ...structuredClone(body) };
      return { data: settings };
    },
    post: async (_, body) => {
      const same = [...reads].find(([, e]) => e.verseItem && e.verseItem === body.verseItem && e.date === body.date);
      const id = same ? same[0] : `id${reads.size + 1}`;
      if (!same) reads.set(id, body);
      return { data: { _id: id } };
    },
    put: async (path, body) => {
      const id = path.split('/').at(-1);
      if (!reads.has(id)) throw missing();
      Object.assign(reads.get(id), body);
    },
    delete: async (path) => {
      if (!reads.delete(path.split('/').at(-1))) throw missing();
    },
    reads,
    settings: () => settings,
  };
};

test('a setting chosen on one device reaches the other; notifications stay its own', async () => {
  const api = accountServer();
  const phone = store({ lifeos_theme: 'system', lifeos_prayer: JSON.stringify({ city: 'dhaka', method: '', asr: '', notify: true }) });
  const web = store({ lifeos_theme: 'dark', lifeos_language: 'en' });
  const sync = (storage) => syncPreferences({ storage, user: 'a', api });

  assert.deepEqual(await sync(phone), []);
  assert.deepEqual(await sync(web), ['prayer']);
  assert.deepEqual(await sync(phone), ['theme']);
  assert.equal(phone.getItem('lifeos_theme'), 'dark');
  assert.equal(JSON.parse(web.getItem('lifeos_prayer')).notify, undefined);
  assert.equal(JSON.parse(phone.getItem('lifeos_prayer')).notify, true);

  phone.setItem('lifeos_theme', 'system');
  markPreference(phone, 'a', 'theme');
  await sync(phone);
  assert.deepEqual(await sync(web), ['theme']);
  assert.equal(web.getItem('lifeos_theme'), 'system');
  assert.deepEqual(await sync(web), []);
});

test('a setting chosen offline is sent later and is not overwritten', async () => {
  const api = accountServer();
  await api.patch('', { language: 'ar' });
  const phone = store({ lifeos_language: 'bn' });
  markPreference(phone, 'a', 'language');
  const offline = { ...api, get: async () => { throw new Error('offline'); } };
  await assert.rejects(syncPreferences({ storage: phone, user: 'a', api: offline }), /offline/);
  await syncPreferences({ storage: phone, user: 'a', api });
  assert.equal(phone.getItem('lifeos_language'), 'bn');
  assert.equal(api.settings().language, 'bn');
});

test('someone else signing in on the same device does not get the settings of the first', async () => {
  const device = store({ lifeos_macro_settings: JSON.stringify({ presetId: 'keto', bodyProfile: { age: 30 } }) });
  markPreference(device, 'a', 'macros');
  const first = accountServer();
  await syncPreferences({ storage: device, user: 'a', api: first });
  assert.equal(first.settings().macros.presetId, 'keto');
  const second = accountServer();
  await syncPreferences({ storage: device, user: 'b', api: second });
  await syncPreferences({ storage: device, user: 'b', api: second });
  assert.deepEqual(second.settings(), {});
});

test('verses marked or removed on one device are the same on the other', async () => {
  const api = accountServer();
  const t = (key) => getTranslation('en', key);
  const load = async (source, n) => JSON.parse(readFileSync(new URL(`../public/verses/${source}/${n}.json`, import.meta.url), 'utf8'));
  const phone = store();
  const web = store();
  const at = new Date(2026, 11, 24, 12).getTime();
  const sync = async (storage) => {
    const options = { storage, user: 'a', api, language: 'en', t, load };
    await sendReads(options);
    return receiveReads(options);
  };
  const items = (storage) => logFor(storage, 'a').map((e) => e.item).sort();

  // Both marked the same verse that day, before either was online.
  await addRead(phone, { item: 'quran-261', at, user: 'a' }, load);
  await addRead(phone, { item: 'muslim-0', at: at + 1, user: 'a' }, load);
  await addRead(web, { item: 'quran-261', at: at + 2, user: 'a' }, load);
  await sync(phone);
  assert.equal(await sync(web), true);
  assert.equal(await sync(web), false);
  assert.equal(api.reads.size, 2);
  assert.deepEqual(items(web), ['muslim-0', 'quran-261']);
  assert.ok(loadLog(web).every((e) => e.ref && e.id));

  // Removed on the web, then gone from the phone.
  const entry = loadLog(web).find((e) => e.item === 'muslim-0');
  await api.delete(`/islamic/hadith/${entry.id}`);
  removeRead(web, entry);
  assert.equal(await sync(phone), true);
  assert.deepEqual(items(phone), ['quran-261']);

  // Added by an older version of the app: kept, and now known to the web too.
  api.reads.set('old', { date: '2026-12-20' });
  phone.setItem('lifeos_verse_log', JSON.stringify([{ item: 'quran-0', at, user: 'a', id: 'old' }, ...loadLog(phone)]));
  await sync(phone);
  await sync(web);
  assert.deepEqual(items(phone), ['quran-0', 'quran-261']);
  assert.deepEqual(items(web), ['quran-0', 'quran-261']);
});
