import { getFormattedDate } from './dateHelpers.js';

// When a habit is due, and how a day or week of habits went. Dates are
// YYYY-MM-DD strings; weeks run Sunday to Saturday, like the calendar.

export const DAY_CODES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const HABIT_CATEGORIES = ['Health', 'Learning', 'Productivity', 'Project / Work', 'Deen', 'Family & Home', 'Mindset', 'Other'];

// Older habits were saved under other names for the same categories.
const CATEGORY_ALIASES = {
  Work: 'Project / Work',
  Project: 'Project / Work',
  Projects: 'Project / Work',
  'Work & Projects': 'Project / Work',
  Mindfulness: 'Mindset',
  General: 'Other',
};
export const categoryOf = (habit) => CATEGORY_ALIASES[habit.category] || habit.category || 'Other';

// What can tick a habit by itself. The server's list is in server/utils/autoHabits.js.
export const AUTO_TRACKERS = ['salah', 'quran', 'hadith', 'workout', 'fasting', 'study', 'sleep'];
export const AUTO_PRAYERS = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
// These can ask for a least number of minutes.
export const AUTO_TIMED = ['workout', 'study', 'sleep'];

// 'salah:Fajr' → { tracker: 'salah', prayer: 'Fajr' }; plain 'salah' is all five.
export const readAutoFrom = (autoFrom) => {
  const [tracker, prayer = ''] = (autoFrom || '').split(':');
  return AUTO_TRACKERS.includes(tracker) ? { tracker, prayer } : { tracker: '', prayer: '' };
};

const toDate = (str) => {
  const [y, m, d] = str.split('-').map(Number);
  return new Date(y, m - 1, d);
};

export const weekOf = (date) => {
  const day = toDate(date);
  return DAY_CODES.map((_, i) => getFormattedDate(new Date(day.getFullYear(), day.getMonth(), day.getDate() - day.getDay() + i)));
};

export const isDone = (habit) => Boolean(habit.completedToday || habit.isCompletedToday);

// The days a habit was done in the week that `date` falls in.
export const doneDays = (habit, date) => {
  const week = weekOf(date);
  return (habit.doneThisWeek || []).filter((d) => week.includes(d));
};

const frequencyOf = (habit) => (habit.targetFrequency || 'daily').toLowerCase();

const customDays = (habit) => (habit.customDays?.length ? habit.customDays : DAY_CODES);

// Weekly habits are due until they are done once that week.
export const isPlanned = (habit, date) => {
  const frequency = frequencyOf(habit);
  if (frequency === 'custom') return customDays(habit).includes(DAY_CODES[toDate(date).getDay()]);
  if (frequency === 'weekly') return !doneDays(habit, date).some((d) => d !== date);
  return true;
};

// Habits missed the longest come first; ones never done lead.
const waiting = (habit) => habit.daysSinceLastCompleted || (habit.lastCompletedDate ? 1 : 1000);
const byWaiting = (a, b) => waiting(b) - waiting(a) || String(a.createdAt || '').localeCompare(String(b.createdAt || ''));

export const groupHabits = (habits, date) => {
  const todo = [];
  const done = [];
  const later = [];
  for (const habit of habits) (isDone(habit) ? done : isPlanned(habit, date) ? todo : later).push(habit);
  todo.sort(byWaiting);
  done.sort((a, b) => (b.currentStreak || 0) - (a.currentStreak || 0));
  return { todo, done, later };
};

// What to say about a habit: a day streak only makes sense for daily ones.
export const habitStatus = (habit, date) => {
  const done = doneDays(habit, date);
  const frequency = frequencyOf(habit);
  if (frequency === 'weekly') return { kind: done.length ? 'weekDone' : 'weekOpen' };
  if (frequency === 'custom') {
    const days = customDays(habit);
    const kept = done.filter((d) => days.includes(DAY_CODES[toDate(d).getDay()])).length;
    return { kind: 'weekCount', done: kept, of: days.length };
  }
  if (isDone(habit) || habit.currentStreak > 0) return { kind: 'streak', days: habit.currentStreak || 1 };
  if (!habit.lastCompletedDate) return { kind: 'new' };
  return { kind: 'lastDone', days: Math.max(1, Math.round((toDate(date) - toDate(habit.lastCompletedDate)) / 86400000)) };
};

// One entry per day of the week: how many habits were done, out of those due.
export const weekProgress = (habits, date, today = getFormattedDate()) =>
  weekOf(date).map((day) => {
    let done = 0;
    let total = 0;
    for (const habit of habits) {
      const did = doneDays(habit, day).includes(day);
      const existed = !habit.createdAt || getFormattedDate(habit.createdAt) <= day;
      if (did) done += 1;
      if (did || (existed && isPlanned(habit, day) && frequencyOf(habit) !== 'weekly')) total += 1;
    }
    return { date: day, done, total, isFuture: day > today };
  });
