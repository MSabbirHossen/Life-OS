// Which prayers are already recorded, kept on this device so that it does not
// ask about them. The storage is passed in, so this can be tested with node --test.
import { PRAYERS } from './prayerTimes.js';

export const LOGGED_KEY = 'lifeos_prayers_logged';
export const PRAYER_LOGGED = 'lifeos-prayer-logged';
const DATE = /^\d{4}-\d{2}-\d{2}$/;

// { '2026-12-26': ['fajr', …] }, the last few days only.
export const loadLogged = (storage) => {
  try {
    const saved = JSON.parse(storage.getItem(LOGGED_KEY)) || {};
    return Object.fromEntries(Object.entries(saved).filter(([date, ids]) => DATE.test(date) && Array.isArray(ids)));
  } catch {
    return {};
  }
};

const save = (storage, date, ids) => {
  const days = Object.entries({ ...loadLogged(storage), [date]: ids }).sort(([a], [b]) => b.localeCompare(a));
  storage.setItem(LOGGED_KEY, JSON.stringify(Object.fromEntries(days.slice(0, 3))));
};

const isLogged = (status) => Boolean(status) && status !== 'pending' && status !== 'unlogged';

// Whether a status counts as prayed. Every page counts with this.
export const isPrayed = (status) => isLogged(status) && status !== 'missed';

// The server's logs of one day: [{ salah: 'Fajr', status }].
export const saveLogged = (storage, date, logs) =>
  save(storage, date, PRAYERS.filter((id) => logs.some((l) => l.salah?.toLowerCase() === id && isLogged(l.status))));

export const markLogged = (storage, date, prayer, status) => {
  const id = prayer.toLowerCase();
  const others = (loadLogged(storage)[date] || []).filter((p) => p !== id);
  save(storage, date, isLogged(status) ? [...others, id] : others);
};

// Call it wherever a prayer is recorded: its question is then taken back.
export const notePrayer = (date, prayer, status) => {
  markLogged(localStorage, date, prayer, status);
  window.dispatchEvent(new Event(PRAYER_LOGGED));
};

// The prayer a notification asks about, from the page's address, or null.
export const prayerToRecord = (params) => {
  const id = params.get('record');
  const date = params.get('date');
  return PRAYERS.includes(id) && DATE.test(date) ? { id, date } : null;
};
