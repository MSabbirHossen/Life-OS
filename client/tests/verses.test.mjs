import assert from 'node:assert/strict';
import test from 'node:test';
import { existsSync, readFileSync } from 'node:fs';
import { CHUNK, SIZES } from '../src/config/verseIndex.js';
import { SURAHS_BN } from '../src/config/surahsBn.js';
import { translations, getTranslation } from '../src/i18n/index.js';
import { notificationsFor } from '../src/utils/phoneNotifications.js';
import { syncPhone } from '../src/utils/phoneSync.js';
import { PRAYER_KEY } from '../src/utils/prayerTimes.js';
import { REMINDERS, pathForReminder } from '../src/utils/reminders.js';
import {
  COUNTS, SOURCES, VERSES_KEY, buildVerseNotifications, linkOf, loadItem, loadVerseSettings, nthOf, parseItem,
  planVerses, randomItem, randomTimes, referenceOf, translationsOf,
} from '../src/utils/verses.js';

const t = (lang) => (key) => getTranslation(lang, key);
const store = (settings) => {
  const map = new Map(settings ? [[VERSES_KEY, JSON.stringify(settings)]] : []);
  return { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, v) };
};
const load = async (source, n) => JSON.parse(readFileSync(new URL(`../public/verses/${source}/${n}.json`, import.meta.url)));
const all = async (source) => {
  const list = [];
  for (let n = 0; n * CHUNK < SIZES[source]; n += 1) list.push(...(await load(source, n)));
  return list;
};
const NOON = new Date(2026, 11, 24, 12);

test('the whole Quran is there: 114 surahs, 6236 verses, each in Arabic, English and two Bangla translations', async () => {
  const quran = await all('quran');
  assert.equal(quran.length, 6236);
  assert.equal(new Set(quran.map((v) => `${v.s}:${v.a}`)).size, 6236);
  assert.equal(new Set(quran.map((v) => v.s)).size, 114);
  assert.equal(SURAHS_BN.length, 114);
  for (const v of quran) assert.ok(v.ar && v.en && v.bn.length === 2 && v.bn.every(Boolean) && !/\[[০-৯]/.test(v.bn[1]), `${v.s}:${v.a}`);
});

test('every hadith has a text, its own reference and no damaged characters', async () => {
  for (const source of ['bukhari', 'muslim']) {
    const list = await all(source);
    assert.equal(list.length, SIZES[source]);
    assert.equal(new Set(list.map((h) => h.n)).size, list.length);
    for (const h of list) {
      assert.match(h.n, source === 'muslim' ? /^\d+[a-z]?$/ : /^\d+( \(\d\))?$/);
      assert.ok(h.ar || h.en || h.bn, h.n);
      assert.ok(!JSON.stringify(h).includes('\ufffd'), h.n);
    }
    assert.ok(!existsSync(new URL(`../public/verses/${source}/${Math.ceil(list.length / CHUNK)}.json`, import.meta.url)));
  }
});

test('known texts have the right reference', async () => {
  const kursi = await loadItem('quran-261', load);
  assert.equal(referenceOf(kursi, 'en', t('en')), 'Quran 2:255 · Al-Baqarah');
  assert.equal(referenceOf(kursi, 'bn', t('bn')), 'কুরআন ২:২৫৫ · আল-বাকারা');
  assert.equal(linkOf(kursi).url, 'https://quran.com/2/255');
  assert.deepEqual(translationsOf(kursi, 'bn', t('bn')).map((x) => x.by), ['মুহিউদ্দীন খান', 'আবু বকর যাকারিয়া']);
  assert.deepEqual(translationsOf(kursi, 'ar', t('ar')), []);
  const envy = (await all('muslim')).find((h) => h.n === '2564a');
  assert.match(envy.en, /Don't nurse grudge|envy/i);
  assert.equal(linkOf({ source: 'muslim', ...envy }).url, 'https://sunnah.com/muslim:2564a');
  assert.equal(linkOf({ source: 'bukhari', n: '1390 (2)' }).url, 'https://sunnah.com/bukhari:1390');
});

test('every text comes up once before any repeats', () => {
  for (const source of SOURCES) {
    const size = SIZES[source];
    // The order is rebuilt for each pick, so sample its start and its seams.
    const picks = Array.from({ length: 300 }, (_, i) => nthOf(source, 42, i));
    assert.equal(new Set(picks).size, 300);
    assert.ok(picks.every((p) => p >= 0 && p < size));
    assert.notDeepEqual(picks.slice(0, 20), Array.from({ length: 20 }, (_, i) => nthOf(source, 42, size + i)));
  }
  const muslim = new Set(Array.from({ length: SIZES.muslim }, (_, i) => nthOf('muslim', 7, i)));
  assert.equal(muslim.size, SIZES.muslim);
});

test('times are random, inside the chosen hours, in order and never close together', () => {
  for (const count of COUNTS) {
    for (const [from, to, hours] of [['08:00', '22:00', 14], ['20:00', '02:00', 6]]) {
      const times = randomTimes(NOON, { from, to, count }, Math.random);
      const start = new Date(2026, 11, 24, Number(from.slice(0, 2))).getTime();
      assert.equal(times.length, count);
      assert.ok(times[0] >= start && times.at(-1) <= start + hours * 3600000);
      times.slice(1).forEach((x, i) => assert.ok(x - times[i] >= (hours * 3600000 * 0.2) / count - 1));
    }
  }
});

test('opening the app again keeps the plan; new settings replace it without skipping texts', () => {
  const storage = store({ count: 5, sources: ['quran'] });
  const first = planVerses(storage, NOON);
  assert.ok(first.length >= 13 * 5 && first.every((c) => c.at > NOON.getTime()));
  assert.deepEqual(planVerses(storage, NOON), first);

  const later = new Date(2026, 11, 26, 12);
  const kept = planVerses(storage, later);
  assert.deepEqual(kept.slice(0, 20), first.filter((c) => c.at > later.getTime()).slice(0, 20));
  assert.equal(new Set(kept.map((c) => c.item)).size, kept.length);

  const nextUp = kept[0].n;
  storage.setItem(VERSES_KEY, JSON.stringify({ count: 1, sources: ['quran'] }));
  assert.equal(planVerses(storage, later)[0].n, nextUp);
  storage.setItem(VERSES_KEY, JSON.stringify({ on: false }));
  assert.deepEqual(planVerses(storage, later), []);
});

test('only chosen sources are used, and damaged settings fall back to the defaults', () => {
  const sources = (list) => new Set(Array.from({ length: 200 }, () => randomItem(list).split('-')[0]));
  assert.deepEqual([...sources(['muslim'])], ['muslim']);
  assert.equal(sources(SOURCES).size, 3);
  assert.deepEqual(loadVerseSettings(store({ count: 99, from: '25:00', sources: ['x'] })), {
    on: true, count: 3, from: '08:00', to: '22:00', sources: SOURCES,
  });
});

test('notifications carry the reference, the translator and the text to open', async () => {
  for (const lang of ['en', 'bn', 'ar']) {
    const list = await buildVerseNotifications(store({ count: 12 }), NOON, lang, t(lang), { load });
    assert.equal(list.length, 60);
    for (const n of list) {
      assert.ok(n.title && n.body && n.body.length < 450, `${n.extra.item}: ${n.body.length}`);
      // "verses." also ends sentences in the translations; a missing key has more after it.
      assert.ok(!/undefined|verses\.[a-z]/.test(n.title + n.largeBody), n.largeBody);
      assert.equal(pathForReminder({ notification: n }), `/reflect?item=${n.extra.item}`);
    }
    assert.ok(list.at(-1).body.endsWith(t(lang)('verses.lastBody')));
  }
  assert.equal(pathForReminder({ notification: { extra: { path: '/reflect', item: 'quran-99999' } } }), '/reflect');
  assert.equal(parseItem('quran-0&x=1'), null);
});

test('iOS stays within 64 with everything on; unreadable texts leave the old ones', async () => {
  const pending = new Map(REMINDERS.map((r) => [r.number, { id: r.number }]));
  let most = 0;
  const plugin = notificationsFor({
    checkPermissions: async () => ({ display: 'granted' }),
    getPending: async () => ({ notifications: [...pending.values()] }),
    cancel: async ({ notifications }) => notifications.forEach((n) => pending.delete(n.id)),
    schedule: async ({ notifications }) => {
      notifications.forEach((n) => pending.set(n.id, n));
      most = Math.max(most, pending.size);
    },
  }, 'ios');
  const events = [{ _id: 'e', title: 'Class', startDate: '2026-01-01', endDate: '2026-01-01', allDay: false, startTime: '23:59', endTime: '23:59', repeat: 'daily', reminderMinutes: 0 }];
  const storage = store({ on: false });
  const errors = [];
  const sync = (loadVerses = load) => syncPhone({
    plugin, platform: 'ios', storage, events, today: '2026-12-24', language: 'en', rtl: false, t: t('en'), loadVerses, onError: (part) => errors.push(part),
  });
  const verses = () => [...pending.values()].filter((n) => n.id >= 40000);
  await sync();
  assert.equal(verses().length, 0);
  storage.setItem(VERSES_KEY, '{}');
  await sync();
  assert.equal(verses().length, 12);
  storage.setItem(PRAYER_KEY, JSON.stringify({ city: 'riyadh', notify: true }));
  await sync();
  assert.equal(verses().length, 12);
  assert.ok(most <= 64, `${most} at once`);
  assert.deepEqual(errors, []);

  storage.setItem(VERSES_KEY, JSON.stringify({ count: 1 }));
  storage.setItem('lifeos_verses_plan', 'null'); // New picks: texts already read need no loading.
  await sync(async () => { throw new Error('offline'); });
  assert.deepEqual(errors, ['verses']);
  assert.equal(verses().length, 12);
});

test('every language has every verse text', () => {
  const keys = (o) => Object.entries(o).flatMap(([k, v]) => (typeof v === 'string' ? [k] : keys(v).map((x) => `${k}.${x}`)));
  for (const lang of ['bn', 'ar']) assert.deepEqual(keys(translations[lang].verses), keys(translations.en.verses));
});

test('a saved surah or hadith name follows the language', async () => {
  const { hadithLabel, surahLabel } = await import('../src/utils/verses.js');
  const { getTranslation } = await import('../src/i18n/index.js');
  const t = (language) => (key) => getTranslation(language, key);
  assert.equal(surahLabel('Al-Baqarah 2:255', 'bn'), 'আল-বাকারা ২:২৫৫');
  assert.equal(surahLabel('আল-বাকারা ২:২৫৫', 'en'), 'Al-Baqarah 2:255');
  assert.equal(surahLabel('My own note', 'bn'), 'My own note');
  const bangla = hadithLabel('Sahih Muslim 8a', 'bn', t('bn'));
  assert.match(bangla, / ৮ক$/);
  assert.equal(hadithLabel(bangla, 'en', t('en')), 'Sahih Muslim 8a');
  assert.equal(hadithLabel('Riyad as-Salihin 5', 'bn', t('bn')), 'Riyad as-Salihin 5');
});
