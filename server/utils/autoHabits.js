import { Habit } from '../models/Habit.js';
import { HabitLog } from '../models/HabitLog.js';
import { SalahLog } from '../models/SalahLog.js';
import { QuranLog } from '../models/QuranLog.js';
import { HadithLog } from '../models/HadithLog.js';
import { Workout } from '../models/Workout.js';
import { StudySession } from '../models/StudySession.js';
import { TimeLog } from '../models/TimeLog.js';
import { IntermittentFast } from '../models/IntermittentFast.js';
import { studyFromTime } from './studyTime.js';

// A habit with `autoFrom` ticks by itself on the days its tracker has an entry.
// Those ticks are saved as HabitLogs with `auto: true`, so streaks, goals and
// reports read them like any other. Taking the entry away takes back only such
// a tick, never one the user made.

const PRAYERS = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
const sum = (list, field) => list.reduce((total, x) => total + (x[field] || 0), 0);
const prayed = (userId, date, more) => SalahLog.countDocuments({ userId, date, status: { $nin: ['missed', 'pending', 'unlogged'] }, ...more });

const studyMinutes = async (userId, date) => {
  const [sessions, logs] = await Promise.all([
    StudySession.find({ userId, date }).lean(),
    TimeLog.find({ userId, date, category: 'Study' }).lean(),
  ]);
  return sum(sessions, 'durationMinutes') + sum(studyFromTime(sessions, logs), 'studyMinutes');
};

// How much a day has of each source. A habit is done from 1, or from its
// `autoMinutes` where the amount is in minutes.
const SOURCES = {
  salah: async (userId, date) => ((await prayed(userId, date)) >= PRAYERS.length ? 1 : 0),
  ...Object.fromEntries(PRAYERS.map((salah) => [`salah:${salah}`, (userId, date) => prayed(userId, date, { salah })])),
  quran: (userId, date) => QuranLog.countDocuments({ userId, date }),
  hadith: (userId, date) => HadithLog.countDocuments({ userId, date }),
  fasting: async (userId, date) => {
    const doc = await IntermittentFast.findOne({ userId }).select('history').lean();
    return (doc?.history || []).filter((f) => f.date === date && f.status === 'completed').length;
  },
  workout: async (userId, date) => sum(await Workout.find({ userId, date }).lean(), 'durationMinutes'),
  study: studyMinutes,
  sleep: async (userId, date) => sum(await TimeLog.find({ userId, date, category: 'Sleep' }).lean(), 'durationMinutes'),
};
const TIMED = ['workout', 'study', 'sleep'];

// What a habit may save for the two settings; anything else turns them off.
export const readAuto = ({ autoFrom, autoMinutes }) => {
  const from = typeof autoFrom === 'string' && Object.hasOwn(SOURCES, autoFrom) ? autoFrom : '';
  const minutes = Math.round(Number(autoMinutes));
  return { autoFrom: from, autoMinutes: TIMED.includes(from) && minutes > 0 ? Math.min(minutes, 1440) : 0 };
};

const syncHabits = async (userId, habits, dates) => {
  // Several habits can share a source, so each amount is read once.
  const amounts = new Map();
  const amountOf = (source, date) => {
    const key = `${source} ${date}`;
    if (!amounts.has(key)) amounts.set(key, Promise.resolve(SOURCES[source](userId, date)));
    return amounts.get(key);
  };
  await Promise.all(
    habits.flatMap((habit) =>
      dates.map(async (date) => {
        const amount = await amountOf(habit.autoFrom, date);
        const log = { userId, habitId: habit._id, date };
        if (amount < Math.max(1, habit.autoMinutes || 0)) return HabitLog.deleteOne({ ...log, auto: true });
        return HabitLog.updateOne(log, { $setOnInsert: { completed: true, value: habit.targetValue || 1, auto: true } }, { upsert: true });
      })
    )
  );
};

// Call it after a tracker entry was added, changed or removed, with every day it
// touched. A failure here must not fail the entry, which is already saved.
export const syncAutoHabits = async (userId, sources, dates) => {
  try {
    const habits = await Habit.find({ userId, archived: false, autoFrom: { $in: sources } }).lean();
    if (habits.length) await syncHabits(userId, habits, [...new Set(dates.filter(Boolean))]);
  } catch (error) {
    console.error('[Auto habits]:', error.message);
  }
};

export const syncSalah = (userId, salah, date) => syncAutoHabits(userId, ['salah', `salah:${salah}`], [date]);

// A Time page entry can be study or sleep.
export const syncTime = (userId, dates) => syncAutoHabits(userId, ['study', 'sleep'], dates);

// Brings the last week up to date for a habit that was just set to tick by
// itself. One day ahead covers users whose day starts before the server's.
export const syncNewAuto = async (habit) => {
  if (!habit.autoFrom || habit.archived) return;
  const dates = Array.from({ length: 8 }, (_, i) => new Date(Date.now() + (1 - i) * 86400000).toISOString().split('T')[0]);
  try {
    await syncHabits(habit.userId, [habit], dates);
  } catch (error) {
    console.error('[Auto habits]:', error.message);
  }
};
