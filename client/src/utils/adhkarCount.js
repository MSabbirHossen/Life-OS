import { SETS } from '../config/adhkar.js';
import { getFormattedDate } from './dateHelpers.js';

// Where the counter stands today, kept on this device for each account: the
// round on screen ({ morning: [1, 3, …] }), which dhikr is open in each set, and
// the day's log ({ prayer: { subhan: 99 } }), which goes on when a set is said again.
export const storageKey = (userId) => `lifeos_adhkar:${userId || 'guest'}`;
const RESUME_MS = 30 * 60 * 1000;

const each = (value) => Object.fromEntries(Object.entries(SETS).map(([set, items]) => [set, value(items)]));
const newDevice = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (n) => n.toString(16).padStart(2, '0')).join('');
const fresh = (date) => ({ date, device: newDevice(), counts: each((items) => items.map(() => 0)), at: each(() => 0), said: {} });

/** The set people usually read at this hour. */
export const setForHour = (hour) => {
  if (hour < 4 || hour >= 21) return 'sleep';
  if (hour < 12) return 'morning';
  return hour < 15 ? 'prayer' : 'evening';
};

/** A dhikr with no set number is never "done"; it does not hold the set back. */
export const isDone = (set, index, counts) => SETS[set][index][1] > 0 && counts[set][index] >= SETS[set][index][1];
export const isSetDone = (set, counts) => SETS[set].every(([, times], i) => times === 0 || isDone(set, i, counts));

/** The next dhikr still to say after `index`, going round to any that were skipped. */
export const nextOpen = (set, index, counts) => {
  const total = SETS[set].length;
  for (let step = 1; step <= total; step += 1) {
    const i = (index + step) % total;
    if (SETS[set][i][1] > 0 && !isDone(set, i, counts)) return i;
  }
  return index;
};

/** Open the next dhikr if the one on screen is complete. */
export const openNext = (state, set) =>
  isDone(set, state.at[set], state.counts) ? { ...state, at: { ...state.at, [set]: nextOpen(set, state.at[set], state.counts) } } : state;

/** Add (or take away) some from the dhikr on screen. A round never goes past its number. */
export const addCount = (state, set, by) => {
  const index = state.at[set];
  const [id, times] = SETS[set][index];
  const before = state.counts[set][index];
  const count = Math.max(0, Math.min(before + by, times || Infinity));
  const said = Math.max(0, (state.said[set]?.[id] || 0) + count - before);
  return {
    ...state,
    counts: { ...state.counts, [set]: state.counts[set].map((n, i) => (i === index ? count : n)) },
    said: { ...state.said, [set]: { ...state.said[set], [id]: said } },
  };
};

export const openAt = (state, set, index) => ({ ...state, at: { ...state.at, [set]: index } });

export const restart = (state, set) => ({
  ...state,
  counts: { ...state.counts, [set]: SETS[set].map(() => 0) },
  at: { ...state.at, [set]: 0 },
});

/** Today's counts as saved, or a fresh start on a new day or if they cannot be read. */
export const readCounts = (raw, now = new Date()) => {
  const date = getFormattedDate(now);
  const byClock = setForHour(now.getHours());
  try {
    const saved = JSON.parse(raw);
    const fits = Object.entries(SETS).every(
      ([set, items]) =>
        saved.counts[set].length === items.length && saved.counts[set].every(Number.isInteger) && items[saved.at[set]],
    );
    if (saved.date === date && fits && saved.device && saved.said) {
      const state = Object.keys(SETS).reduce(openNext, { date, device: saved.device, counts: saved.counts, at: saved.at, said: saved.said });
      const recent = SETS[saved.set] && now.getTime() - saved.savedAt < RESUME_MS;
      return { state, set: recent ? saved.set : byClock };
    }
  } catch {
    // Nothing saved yet, or not readable: start fresh.
  }
  return { state: fresh(date), set: byClock };
};

export const writeCounts = (state, set, now = new Date()) => JSON.stringify({ ...state, set, savedAt: now.getTime() });
