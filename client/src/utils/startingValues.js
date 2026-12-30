import { getFormattedDate } from './dateHelpers.js';
import { hijriParts } from './hijri.js';

// What a new entry starts with, so that most of the form is already right.

// The meal of this hour. For another day, the first main meal not written yet.
export const mealTypeFor = (date, meals = [], now = new Date()) => {
  if (date === getFormattedDate(now)) {
    const hour = now.getHours();
    if (hour >= 4 && hour < 11) return 'Breakfast';
    if (hour >= 11 && hour < 16) return 'Lunch';
    if (hour >= 16 && hour < 18) return 'Snack';
    return 'Dinner';
  }
  return ['Breakfast', 'Lunch', 'Dinner'].find((type) => !meals.some((meal) => meal.mealType === type)) || 'Snack';
};

// The fast a day is known for, from its Hijri date and weekday; else a voluntary one.
export const fastTypeFor = (date) => {
  const hijri = hijriParts(date);
  if (hijri) {
    const { day, month } = hijri;
    if (month === 9) return 'ramadan';
    if (month === 12 && day === 9) return 'arafah';
    if (month === 1 && (day === 9 || day === 10)) return 'ashura';
    // The 13th of Dhul Hijjah is one of the days of Tashriq, not a white day.
    if (day >= 13 && day <= 15 && !(month === 12 && day === 13)) return 'ayyam_al_beed';
  }
  const [y, m, d] = date.split('-').map(Number);
  return [1, 4].includes(new Date(y, m - 1, d).getDay()) ? 'sunnah_mon_thu' : 'nafl';
};

const newestFirst = (a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || ''));

// The newest entry of each kind, newest first. `keyOf` says which are the same.
export const recentOf = (entries, keyOf, limit = 6) => {
  const seen = new Set();
  return [...entries]
    .sort(newestFirst)
    .filter((entry) => {
      const key = keyOf(entry);
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, limit);
};

const clock = (minutes) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
const minutesOf = (time) => {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
};

// Start and end of a new time entry. Today it is what was just done: from the
// last entry until now, or the past hour when that is long ago.
export const timeSpanFor = (date, logs = [], now = new Date()) => {
  const last = logs.map((log) => log.endTime).filter(Boolean).sort().at(-1);
  if (date !== getFormattedDate(now)) {
    const start = last ? minutesOf(last) : 9 * 60;
    return { startTime: clock(start), endTime: clock((start + 60) % 1440) };
  }
  const end = now.getHours() * 60 + now.getMinutes();
  const since = last ? end - minutesOf(last) : 0;
  const start = since > 0 && since <= 240 ? minutesOf(last) : Math.max(0, end - 60);
  return { startTime: clock(start), endTime: clock(end) };
};
