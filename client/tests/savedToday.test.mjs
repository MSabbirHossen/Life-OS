import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SAVED_TODAY_KEY, clearSavedToday, readSavedToday, saveToday } from '../src/utils/savedToday.js';

const me = { _id: 'me' };
const store = (user = me) => {
  const m = new Map([['lifeos_user', JSON.stringify(user)]]);
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) };
};
const page = (date) => ({
  date,
  data: {
    date,
    userGoals: { dailyCalorieGoal: 1800 },
    summary: {
      journal: { promptAnswer: 'private' },
      streak: { currentStreak: 4, isSecuredToday: true },
      salah: { prayerMap: { Fajr: 'onTime' } },
      calories: { intake: 900, goal: 1800 },
      finance: { currency: 'SAR', expensesToday: 20, expensesMonth: 300 },
      habits: { activeCount: 3, plannedCount: 2, completedTodayCount: 2 },
    },
  },
  fast: { status: 'fasting' },
  fastSummary: { totalCompleted: 7 },
});

test('the same day comes back as it was', () => {
  const s = store();
  saveToday(s, me, page('2026-12-27'));
  const saved = readSavedToday(s, me, '2026-12-27');
  assert.deepEqual(saved.data, page('2026-12-27').data);
  assert.equal(saved.fast.status, 'fasting');
});

test("a new day never shows yesterday's entries", () => {
  const s = store();
  saveToday(s, me, page('2026-12-27'));
  const { data, fast, fastSummary } = readSavedToday(s, me, '2026-12-28');
  assert.equal(data.date, '2026-12-28');
  assert.equal(data.summary.salah, undefined);
  assert.equal(data.summary.journal, undefined);
  assert.equal(data.summary.calories.intake, undefined);
  assert.equal(data.summary.habits.completedTodayCount, undefined);
  assert.equal(data.summary.finance.expensesToday, 0);
  assert.equal(data.summary.finance.expensesMonth, 300);
  assert.deepEqual(data.summary.streak, { currentStreak: 4, isSecuredToday: false });
  assert.equal(fast, null);
  assert.equal(fastSummary.totalCompleted, 7);
});

test('a missed day ends the streak and a new month starts at zero', () => {
  const s = store();
  saveToday(s, me, page('2026-12-30'));
  const { summary } = readSavedToday(s, me, '2027-01-01').data;
  assert.equal(summary.streak.currentStreak, 0);
  assert.equal(summary.finance.expensesMonth, 0);
  assert.equal(readSavedToday(s, me, '2026-12-31').data.summary.streak.currentStreak, 4);
});

test('it is only for the account it was saved for', () => {
  const s = store();
  saveToday(s, me, page('2026-12-27'));
  assert.equal(readSavedToday(s, { _id: 'other' }, '2026-12-27'), null);
  assert.equal(readSavedToday(s, null, '2026-12-27'), null);
});

test('an answer that arrives after signing out is not saved', () => {
  const s = store();
  s.removeItem('lifeos_user');
  saveToday(s, me, page('2026-12-27'));
  assert.equal(s.getItem(SAVED_TODAY_KEY), null);
});

test('signing out removes it, and broken or future data is ignored', () => {
  const s = store();
  saveToday(s, me, page('2026-12-27'));
  assert.equal(readSavedToday(s, me, '2026-12-26'), null);
  clearSavedToday(s);
  assert.equal(readSavedToday(s, me, '2026-12-27'), null);
  s.setItem(SAVED_TODAY_KEY, '{oops');
  assert.equal(readSavedToday(s, me, '2026-12-27'), null);
});
