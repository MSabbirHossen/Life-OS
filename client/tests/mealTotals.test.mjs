import test from 'node:test';
import assert from 'node:assert/strict';
import { guestMealsOn, withDayTotals } from '../src/utils/mealTotals.js';

const rice = { calories: 112, protein: 2.6, carbs: 24, fat: 0.9 };
const egg = { calories: 77.6, protein: 6.3, carbs: 0.6, fat: 5.3 };
const meals = [
  { _id: 'a', date: '2026-12-26', items: [rice, egg] },
  { _id: 'b', date: '2026-12-26', items: [egg] },
  { _id: 'c', date: '2026-12-25', items: [rice] },
];

test('a day adds up its own meals only', () => {
  const day = guestMealsOn(meals, '2026-12-26');
  assert.deepEqual(day.map((m) => m.totalCalories), [190, 78]);
  const summary = withDayTotals({ dailyCalorieGoal: 2000, waterGlasses: 3 }, day);
  assert.deepEqual(summary, {
    dailyCalorieGoal: 2000,
    waterGlasses: 3,
    caloriesConsumed: 268,
    remainingCalories: 1732,
    totalProtein: 15.2,
    totalCarbs: 25.2,
    totalFat: 11.5,
  });
});

test('a day without meals is zero, and going over leaves nothing', () => {
  assert.equal(withDayTotals({}, []).caloriesConsumed, 0);
  assert.equal(withDayTotals({ dailyCalorieGoal: 100 }, guestMealsOn(meals, '2026-12-26')).remainingCalories, 0);
});
