// Random verses of the Quran and hadith from Bukhari and Muslim, sent as
// notifications at random times and shown on the Verse & hadith page. The texts
// are files the app ships with (public/verses). The plugin, storage and loader
// are passed in, so this can be tested with node --test.
import { BOOKS, CHUNK, SIZES, SURAHS } from '../config/verseIndex.js';
import { SURAHS_BN } from '../config/surahsBn.js';
import { getTranslation } from '../i18n/index.js';
import { fromDigits, toDigits } from './locale.js';

export const VERSES_KEY = 'lifeos_verses';
export const VERSES_CHANGED = 'lifeos-verses-changed';
export const VERSES_PATH = '/reflect';
export const SOURCES = ['quran', 'bukhari', 'muslim'];
export const COUNTS = [1, 2, 3, 5, 8, 12];
const PLAN_KEY = 'lifeos_verses_plan';
const CHANNEL_ID = 'verses';
const ACTION_TYPE = 'verse';
// Notification IDs 40000–40099 belong to verses (prayers use 30000–30099).
const FIRST_ID = 40000;
export const VERSE_LIMIT = 60;
const DAYS = 14;
const DAY = 86400000;

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const readJson = (storage, key) => {
  try {
    return JSON.parse(storage.getItem(key)) || {};
  } catch {
    return {};
  }
};

export const loadVerseSettings = (storage) => {
  const s = readJson(storage, VERSES_KEY);
  const sources = Array.isArray(s.sources) ? SOURCES.filter((x) => s.sources.includes(x)) : [];
  return {
    on: s.on !== false,
    count: COUNTS.includes(s.count) ? s.count : 3,
    from: TIME.test(s.from) ? s.from : '08:00',
    to: TIME.test(s.to) ? s.to : '22:00',
    sources: sources.length ? sources : SOURCES,
  };
};
export const saveVerseSettings = (storage, settings) => storage.setItem(VERSES_KEY, JSON.stringify(settings));

// --- Picking ---

// Repeatable random numbers from a seed (mulberry32).
const seeded = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
  return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
};

// The nth text of a source in this device's shuffled order. Every text comes up
// once before any repeats; then the source is shuffled again.
export const nthOf = (source, seed, n) => {
  const size = SIZES[source];
  const random = seeded(seed + Math.floor(n / size) * 7919);
  const order = Array.from({ length: size }, (_, i) => i);
  for (let i = size - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order[n % size];
};

// Half the picks are verses, half hadith, when both are chosen.
const pickSource = (sources, random) => {
  const books = sources.filter((s) => s !== 'quran');
  if (!books.length || (sources.includes('quran') && random() < 0.5)) return 'quran';
  return books[Math.floor(random() * books.length)];
};

export const randomItem = (sources, random = Math.random) => {
  const source = pickSource(sources, random);
  return `${source}-${Math.floor(random() * SIZES[source])}`;
};

export const parseItem = (id) => {
  const [, source, index] = /^(quran|bukhari|muslim)-(\d{1,5})$/.exec(id) || [];
  return source && Number(index) < SIZES[source] ? { source, index: Number(index) } : null;
};

// --- Planning ---

const at = (day, time) => {
  const [h, m] = time.split(':').map(Number);
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m).getTime();
};

// Random moments between `from` and `to`, one in each equal part of that time,
// and never close together. A `to` before `from` is after midnight.
export const randomTimes = (day, { from, to, count }, random) => {
  const start = at(day, from);
  const end = at(day, to);
  const part = ((end > start ? end : end + DAY) - start) / count;
  return Array.from({ length: count }, (_, i) => Math.round(start + part * (i + random() * 0.8)));
};

export const dayKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/**
 * What is coming up: [{ at, source, n, item }], saved so that opening the app
 * again keeps the same times and texts. New settings start a new plan; texts
 * that were not sent yet go back in the order.
 */
export const planVerses = (storage, now, random = Math.random) => {
  const settings = loadVerseSettings(storage);
  const saved = readJson(storage, PLAN_KEY);
  const made = JSON.stringify([settings.count, settings.from, settings.to, settings.sources]);
  const plan = {
    seed: Number.isInteger(saved.seed) ? saved.seed : Math.floor(random() * 2 ** 31),
    next: Object.fromEntries(SOURCES.map((s) => [s, Number.isInteger(saved.next?.[s]) ? saved.next[s] : 0])),
    made,
    through: typeof saved.through === 'string' ? saved.through : '',
    coming: (Array.isArray(saved.coming) ? saved.coming : []).filter((c) => c.at > now.getTime() && parseItem(c.item)),
  };
  if (!settings.on || saved.made !== made) {
    for (const c of plan.coming) plan.next[c.source] = Math.min(plan.next[c.source], c.n);
    plan.coming = [];
    plan.through = '';
  }
  for (let i = 0; settings.on && i < DAYS; i += 1) {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    if (dayKey(day) <= plan.through) continue;
    for (const time of randomTimes(day, settings, random)) {
      if (time <= now.getTime()) continue;
      const source = pickSource(settings.sources, random);
      const n = plan.next[source];
      plan.next[source] += 1;
      plan.coming.push({ at: time, source, n, item: `${source}-${nthOf(source, plan.seed, n)}` });
    }
    plan.through = dayKey(day);
  }
  plan.coming.sort((a, b) => a.at - b.at);
  storage.setItem(PLAN_KEY, JSON.stringify(plan));
  return plan.coming;
};

// --- Texts ---

const chunks = new Map();
const fetchChunk = async (source, number) => {
  const res = await fetch(`/verses/${source}/${number}.json`);
  if (!res.ok) throw new Error(`Texts not loaded: ${res.status}`);
  return res.json();
};

// One text by its id (`quran-261`), or null for an unknown id.
export const loadItem = async (id, load = fetchChunk) => {
  const known = parseItem(id);
  if (!known) return null;
  const { source, index } = known;
  const number = Math.floor(index / CHUNK);
  const key = `${source}/${number}`;
  if (!chunks.has(key)) {
    const loading = load(source, number);
    chunks.set(key, loading);
    loading.catch(() => chunks.delete(key));
    // Keep memory small: only the latest few files stay.
    if (chunks.size > 12) chunks.delete(chunks.keys().next().value);
  }
  return { source, ...(await chunks.get(key))[index % CHUNK] };
};

const surahsIn = (language) => (language === 'bn' ? SURAHS_BN : SURAHS[language] || SURAHS.en);

// Several versions of one hadith are told apart by a letter: "8a", "৮ক", "٨أ".
const LETTERS = { bn: 'কখগঘঙচছজঝঞটঠডঢণতথদধনপফবভম', ar: 'أبجدهوزحطيكلمنسعفصقرشتثخذض' };
const hadithNumber = (n, language) =>
  toDigits(LETTERS[language] ? n.replace(/[a-z]/g, (x) => LETTERS[language][x.charCodeAt(0) - 97] || x) : n, language);

// "Quran 2:255 · Al-Baqarah" or "Sahih Muslim 863d". The numbers stay in Latin
// digits, so they can be looked up as they are.
export const referenceOf = (item, language, t) => {
  if (item.source !== 'quran') return `${t(`verses.sources.${item.source}`)} ${hadithNumber(item.n, language)}`;
  return `${t('verses.sources.quran')} ${toDigits(`${item.s}:${item.a}`, language)} · ${surahsIn(language)[item.s - 1]}`;
};

/** A hadith's reference as it was saved ("Sahih Muslim 8a"), in the reader's language. */
export const hadithLabel = (saved, language, t) => {
  for (const source of ['bukhari', 'muslim']) {
    for (const from of ['en', 'bn', 'ar']) {
      const book = getTranslation(from, `verses.sources.${source}`);
      const number = saved.startsWith(`${book} `) && fromDigits(saved.slice(book.length + 1).trim());
      const [, digits, letter] = /^(\d+)\s*(\p{L}?)$/u.exec(number || '') || [];
      if (!digits) continue;
      const at = LETTERS[from] ? LETTERS[from].indexOf(letter) : letter.charCodeAt(0) - 97;
      return referenceOf({ source, n: digits + (letter ? String.fromCharCode(97 + at) : '') }, language, t);
    }
  }
  return saved;
};

/** A surah as it was saved ("Al-Baqarah 2:255"), in the reader's language. */
export const surahLabel = (saved, language) => {
  const [, name, rest] = /^(.*?)(\s+[\d০-৯٠-٩:]+)?$/.exec(saved.trim());
  const same = (x) => x.toLowerCase() === name.toLowerCase();
  const index = [SURAHS.en, SURAHS_BN, SURAHS.ar].map((list) => list.findIndex(same)).find((i) => i >= 0);
  return toDigits(`${surahsIn(language)[index] || name}${fromDigits(rest || '')}`, language);
};

// Where a hadith stands in its book, when known. Book names are in English only.
export const placeOf = (item, language, t) => {
  if (!item.b) return '';
  const place = t('verses.place').replace('{book}', toDigits(item.b, language)).replace('{hadith}', toDigits(item.h, language));
  const name = BOOKS[item.source]?.[item.b];
  return language === 'en' && name ? `${place} · ${name}` : place;
};

export const linkOf = (item) =>
  item.source === 'quran'
    ? { site: 'quran', url: `https://quran.com/${item.s}/${item.a}` }
    : { site: 'sunnah', url: `https://sunnah.com/${item.source}:${item.n.split(' ')[0]}` };

/**
 * The translations of a text in the reader's language, each with its
 * translator: [{ text, by, lang }]. Arabic readers need none. A hadith without
 * a Bangla translation falls back to the English one.
 */
export const translationsOf = (item, language, t) => {
  if (language === 'ar' && item.ar) return [];
  if (language === 'bn' && item.source === 'quran') {
    return [
      { text: item.bn[0], by: t('verses.by.khan'), lang: 'bn' },
      { text: item.bn[1], by: t('verses.by.zakaria'), lang: 'bn' },
    ];
  }
  if (language === 'bn' && item.bn) return [{ text: item.bn, by: '', lang: 'bn' }];
  if (item.en) return [{ text: item.en, by: t(`verses.by.${item.source}`), lang: 'en' }];
  return item.bn ? [{ text: item.bn, by: '', lang: 'bn' }] : [];
};

// --- Notifications ---

const clip = (text, max) => {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), max / 2))}…`;
};
const bodyOf = (item, language, t, max) => {
  const texts = translationsOf(item, language, t);
  if (!texts.length) return clip(item.ar, max);
  return texts.map(({ text, by }) => clip(text, max / texts.length) + (by ? `\n— ${by}` : '')).join('\n');
};

// Title and body by language and id, so returning to the app reads no files again.
const written = new Map();

// `full`: put the long text in the body, for phones that shorten it themselves.
// Reads the texts, so do this before removing what the phone already has.
export const buildVerseNotifications = async (storage, now, language, t, { limit = VERSE_LIMIT, load, random, full = false } = {}) => {
  const coming = planVerses(storage, now, random).slice(0, limit);
  const list = [];
  for (const [i, { at: time, item: id }] of coming.entries()) {
    const key = `${language}|${id}`;
    if (!written.has(key)) {
      const item = await loadItem(id, load);
      written.set(key, {
        title: referenceOf(item, language, t),
        body: bodyOf(item, language, t, 300),
        largeBody: bodyOf(item, language, t, 900), // Android, when opened out.
      });
    }
    const { title, body, largeBody } = written.get(key);
    // Only opening the app schedules more, so the last one says so.
    const last = i === coming.length - 1 ? `\n${t('verses.lastBody')}` : '';
    list.push({
      id: FIRST_ID + i,
      channelId: CHANNEL_ID,
      actionTypeId: ACTION_TYPE,
      title,
      body: (full ? largeBody : body) + last,
      largeBody: largeBody + last,
      schedule: { at: new Date(time), allowWhileIdle: true },
      // The time is random anyway.
      isExactNotification: false,
      extra: { path: VERSES_PATH, item: id },
    });
  }
  return list;
};

export const cancelVerseNotifications = async (plugin) => {
  const { notifications: pending } = await plugin.getPending();
  const old = pending.filter((n) => n.id >= FIRST_ID && n.id < FIRST_ID + 100).map((n) => ({ id: n.id }));
  if (old.length) await plugin.cancel({ notifications: old });
};

export const scheduleVerseNotifications = async (plugin, notifications, t) => {
  if (!notifications.length || (await plugin.checkPermissions()).display !== 'granted') return;
  await plugin.createChannel({ id: CHANNEL_ID, name: t('verses.title'), importance: 4 });
  // iOS keeps the button's action in Verses.swift, also while the app is closed.
  await plugin.registerActionTypes?.({ types: [{ id: ACTION_TYPE, actions: [{ id: 'read', title: t('verses.markRead') }] }] });
  await plugin.schedule({ notifications });
};

// Android: replaces all the verse notifications the app itself has waiting.
export const scheduleVerseAlarms = (alarms, notifications, t) =>
  alarms.schedule({
    channel: t('verses.title'),
    read: t('verses.markRead'),
    notifications: notifications.map(({ title, body, largeBody, schedule, extra }) => ({
      at: schedule.at.getTime(), title, body, largeBody, item: extra.item,
    })),
  });
