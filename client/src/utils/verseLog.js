// The verses and hadith marked as read, kept on this device and added to the
// account's Quran and hadith logs when signed in. Storage, network and loader
// are passed in, so this can be tested with node --test.
import { dayKey, loadItem, parseItem, referenceOf, translationsOf } from './verses.js';

export const VERSE_LOG_KEY = 'lifeos_verse_log';
export const VERSE_LOG_CHANGED = 'lifeos-verse-log-changed';
const MOST = 1000;

// Newest first: { item, at, ref?, user, id? }. `ref` is what the reference is
// made of, `id` the entry on the server once it is there.
export const loadLog = (storage) => {
  try {
    const list = JSON.parse(storage.getItem(VERSE_LOG_KEY));
    return Array.isArray(list) ? list.filter((e) => parseItem(e?.item) && Number.isFinite(e.at)) : [];
  } catch {
    return [];
  }
};
const save = (storage, list) =>
  storage.setItem(VERSE_LOG_KEY, JSON.stringify([...list].sort((a, b) => b.at - a.at).slice(0, MOST)));
const same = (a, b) => a.item === b.item && a.at === b.at;

// Someone's own entries, and those marked before anyone signed in.
const belongsTo = (entry, user) => !entry.user || entry.user === user;
export const logFor = (storage, user) => loadLog(storage).filter((e) => belongsTo(e, user));

const refOf = ({ s, a, n }) => (s ? { s, a } : { n });

// Once a day per text. False when it was already there.
export const addRead = async (storage, { item, at, user = null }, load) => {
  if (!parseItem(item) || !Number.isFinite(at)) return false;
  const text = await loadItem(item, load).catch(() => null);
  const day = dayKey(new Date(at));
  const list = loadLog(storage);
  if (list.some((e) => e.item === item && belongsTo(e, user) && dayKey(new Date(e.at)) === day)) return false;
  save(storage, [{ item, at, user, ...(text ? { ref: refOf(text) } : {}) }, ...list]);
  return true;
};

export const removeRead = (storage, entry) => save(storage, loadLog(storage).filter((e) => !same(e, entry)));

export const titleOf = ({ item, ref }, language, t) => {
  const { source } = parseItem(item);
  return ref ? referenceOf({ source, ...ref }, language, t) : t(`verses.sources.${source}`);
};

const pathOf = (item) => (parseItem(item).source === 'quran' ? '/islamic/quran' : '/islamic/hadith');

// The entry as the Quran and hadith logs keep it. A verse counts as one ayah, not a page.
export const logEntryFor = ({ item, at }, text, language, t) => {
  const date = dayKey(new Date(at));
  const reference = referenceOf(text, language, t);
  if (parseItem(item).source === 'quran') {
    return { date, surahName: `${reference.split(' · ')[1]} ${text.s}:${text.a}`, pagesRead: 0, ayatsRead: 1 };
  }
  return { date, text: translationsOf(text, language, t)[0]?.text || text.ar, reference };
};

export const removeFromServer = (entry, api) => api.delete(`${pathOf(entry.item)}/${entry.id}`);

let queue = Promise.resolve();

/**
 * Adds what the server does not have yet, one at a time. Stops at the first
 * failure; the rest is sent next time. Resolves to how many were added.
 */
export const sendReads = (options) => {
  const result = queue.then(() => send(options));
  queue = result.catch(() => {});
  return result;
};
const send = async ({ storage, user, api, language, t, load }) => {
  let sent = 0;
  for (const entry of logFor(storage, user).filter((e) => !e.id).reverse()) {
    const text = await loadItem(entry.item, load);
    const { data } = await api.post(pathOf(entry.item), logEntryFor(entry, text, language, t));
    const list = loadLog(storage);
    if (list.some((e) => same(e, entry))) {
      save(storage, list.map((e) => (same(e, entry) ? { ...e, user, id: data._id, ref: refOf(text) } : e)));
      sent += 1;
    } else {
      // Taken off the list while it was being sent.
      await removeFromServer({ ...entry, id: data._id }, api);
    }
  }
  return sent;
};
