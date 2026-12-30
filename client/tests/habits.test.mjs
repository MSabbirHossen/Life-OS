import test from 'node:test';
import assert from 'node:assert/strict';
import { categoryOf, groupHabits, HABIT_CATEGORIES, habitStatus, isPlanned, readAutoFrom, weekOf, weekProgress } from '../src/utils/habits.js';
import { en } from '../src/i18n/en.js';
import { bn } from '../src/i18n/bn.js';
import { ar } from '../src/i18n/ar.js';

const SUN = '2026-12-27';
const WED = '2026-12-30';

test('weeks run Sunday to Saturday, across a new year', () => {
  assert.deepEqual(weekOf(WED), ['2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02']);
});

test('chosen days are only planned on those days', () => {
  const habit = { targetFrequency: 'custom', customDays: ['Sun', 'Tue'] };
  assert.equal(isPlanned(habit, SUN), true);
  assert.equal(isPlanned(habit, WED), false);
  assert.equal(isPlanned({ targetFrequency: 'custom', customDays: [] }, WED), true);
});

test('a weekly habit is planned until it is done once that week', () => {
  assert.equal(isPlanned({ targetFrequency: 'weekly', doneThisWeek: [] }, WED), true);
  assert.equal(isPlanned({ targetFrequency: 'weekly', doneThisWeek: [SUN] }, WED), false);
  assert.equal(isPlanned({ targetFrequency: 'weekly', doneThisWeek: [WED] }, WED), true);
});

test('habits are grouped, and the ones waiting longest come first', () => {
  const { todo, done, later } = groupHabits(
    [
      { _id: 'a', daysSinceLastCompleted: 1, lastCompletedDate: '2026-12-29' },
      { _id: 'b', daysSinceLastCompleted: 1003 },
      { _id: 'c', isCompletedToday: true },
      { _id: 'd', targetFrequency: 'custom', customDays: ['Fri'] },
      { _id: 'e', targetFrequency: 'custom', customDays: ['Fri'], completedToday: true },
    ],
    WED
  );
  assert.deepEqual(todo.map((h) => h._id), ['b', 'a']);
  assert.deepEqual(done.map((h) => h._id), ['c', 'e']);
  assert.deepEqual(later.map((h) => h._id), ['d']);
});

test('only daily habits speak of day streaks', () => {
  assert.deepEqual(habitStatus({ currentStreak: 4, lastCompletedDate: '2026-12-29' }, WED), { kind: 'streak', days: 4 });
  assert.deepEqual(habitStatus({ currentStreak: 0, lastCompletedDate: '2026-12-26' }, WED), { kind: 'lastDone', days: 4 });
  assert.deepEqual(habitStatus({}, WED), { kind: 'new' });
  assert.deepEqual(habitStatus({ targetFrequency: 'weekly', doneThisWeek: [SUN] }, WED), { kind: 'weekDone' });
  assert.deepEqual(
    habitStatus({ targetFrequency: 'custom', customDays: ['Sun', 'Tue', 'Thu'], doneThisWeek: [SUN, WED] }, WED),
    { kind: 'weekCount', done: 1, of: 3 }
  );
});

test('the week counts what was due and what was done', () => {
  const week = weekProgress(
    [
      { doneThisWeek: [SUN, WED], createdAt: '2026-12-01T10:00:00' },
      { targetFrequency: 'custom', customDays: ['Tue'], doneThisWeek: [], createdAt: '2026-12-01T10:00:00' },
      { doneThisWeek: [], createdAt: '2026-12-29T10:00:00' },
    ],
    WED,
    WED
  );
  assert.deepEqual(week.map((d) => [d.done, d.total]), [[1, 1], [0, 1], [0, 3], [1, 2], [0, 2], [0, 2], [0, 2]]);
  assert.deepEqual(week.map((d) => d.isFuture), [false, false, false, false, true, true, true]);
});

test('old category names count as today’s', () => {
  assert.equal(categoryOf({ category: 'Work' }), 'Project / Work');
  assert.equal(categoryOf({}), 'Other');
});

test('reads which tracker ticks a habit', () => {
  assert.deepEqual(readAutoFrom('salah:Fajr'), { tracker: 'salah', prayer: 'Fajr' });
  assert.deepEqual(readAutoFrom('salah'), { tracker: 'salah', prayer: '' });
  assert.deepEqual(readAutoFrom('sleep'), { tracker: 'sleep', prayer: '' });
  for (const none of ['', undefined, 'other']) assert.deepEqual(readAutoFrom(none), { tracker: '', prayer: '' });
});

test('every category has a name in all three languages', () => {
  for (const words of [en, bn, ar]) {
    for (const category of HABIT_CATEGORIES) assert.ok(words.habits.categories[category], category);
  }
});
