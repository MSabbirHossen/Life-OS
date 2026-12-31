import assert from 'node:assert/strict';
import test from 'node:test';
import { daysOfWeek, isPlanDue, whyNoMeals } from '../src/utils/plannerView.js';

const day = (date, more = {}) => ({ date, status: 'planned', ...more });
const week = (startDate, endDate, dates) => ({ startDate, endDate, days: dates.map((d) => day(d)) });

test('a week shows workouts and meals by date, with rest days between them', () => {
  const training = week('2026-07-06', '2026-07-08', ['2026-07-06', '2026-07-08']);
  const meals = week('2026-07-06', '2026-07-08', ['2026-07-06', '2026-07-07', '2026-07-08']);
  const days = daysOfWeek(training, [week('2026-07-01', '2026-07-05', ['2026-07-05']), meals]);
  assert.deepEqual(days.map((d) => [d.date.slice(8), Boolean(d.workout), Boolean(d.food)]), [['06', true, true], ['07', false, true], ['08', true, true]]);
  assert.ok(days.every((d) => d.mealWeek === meals));
  assert.equal(daysOfWeek(training, []).length, 2);
});

test('with meals the check-in waits for the last day, without them for the last workout', () => {
  const done = { ...week('2026-07-06', '2026-07-12', []), days: [day('2026-07-06', { status: 'done' })] };
  const meals = { weeks: [week('2026-07-06', '2026-07-12', [])] };
  assert.equal(isPlanDue({ workout: { weeks: [done] }, diet: { weeks: [] } }, '2026-07-07'), true);
  assert.equal(isPlanDue({ workout: { weeks: [done] }, diet: meals }, '2026-07-07'), false);
  assert.equal(isPlanDue({ workout: { weeks: [done] }, diet: meals }, '2026-07-12'), true);
  assert.equal(isPlanDue({ workout: { weeks: [] }, diet: { weeks: [] } }, '2026-07-12'), false);
});

test('who gets no meals', () => {
  assert.equal(whyNoMeals({ medical: true, age: 30, goal: 'fitness' }), 'medical');
  assert.equal(whyNoMeals({ medical: false, age: 17, goal: 'fitness' }), 'young');
  assert.equal(whyNoMeals({ medical: false, age: 3, goal: 'fitness' }), null); // still typing
  assert.equal(whyNoMeals({ medical: false, age: 66, goal: 'lose_fat' }), 'old');
  assert.equal(whyNoMeals({ medical: false, age: 66, goal: 'fitness' }), null);
});
