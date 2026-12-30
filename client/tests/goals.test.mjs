import test from 'node:test';
import assert from 'node:assert/strict';
import { byFinishDate, goalHabits, goalPace } from '../src/utils/goals.js';

const goal = (extra) => ({ linkedHabitIds: ['a'], targetCompletions: 100, totalCompletedCount: 22, progressPercent: 22, ...extra });

test('says how many days a week are needed to finish in time', () => {
  assert.deepEqual(goalPace(goal({ targetDate: '2027-06-30' }), '2026-12-30'), { kind: 'week', days: 3 });
  assert.deepEqual(goalPace(goal({ targetDate: '2027-03-17' }), '2026-12-30'), { kind: 'week', days: 7 });
  assert.deepEqual(goalPace(goal({ targetDate: '2026-12-31', totalCompletedCount: 99 }), '2026-12-30'), { kind: 'week', days: 1 });
});

test('says when the date is too near or has passed', () => {
  assert.equal(goalPace(goal({ targetDate: '2027-01-30' }), '2026-12-30').kind, 'short');
  assert.equal(goalPace(goal({ targetDate: '2026-12-29' }), '2026-12-30').kind, 'late');
});

test('says nothing without a date, without habits or once reached', () => {
  assert.equal(goalPace(goal({ targetDate: '' }), '2026-12-30'), null);
  assert.equal(goalPace(goal({ targetDate: '2027-06-30', linkedHabitIds: [] }), '2026-12-30'), null);
  assert.equal(goalPace(goal({ targetDate: '2026-12-01', progressPercent: 100 }), '2026-12-30'), null);
});

test('goals without a finish date come last', () => {
  const dates = [{ targetDate: '' }, { targetDate: '2028-01-01' }, { targetDate: '2027-01-01' }].sort(byFinishDate).map((g) => g.targetDate);
  assert.deepEqual(dates, ['2027-01-01', '2028-01-01', '']);
});

test('knows which linked habits are due today', () => {
  const habits = [
    { _id: 'a', name: 'Fajr', targetFrequency: 'daily' },
    { _id: 'b', name: 'Gym', targetFrequency: 'custom', customDays: ['Sun'] },
  ];
  // 30 December 2026 is a Wednesday; 'c' was deleted.
  const shown = goalHabits({ linkedHabitIds: ['a', { ...habits[1] }, 'c'], todayCompletedHabitIds: ['a'] }, habits, '2026-12-30');
  assert.deepEqual(shown, [
    { id: 'a', name: 'Fajr', done: true, due: true },
    { id: 'b', name: 'Gym', done: false, due: false },
  ]);
});
