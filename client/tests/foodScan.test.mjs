import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isReady, portionOf, toMeal, totalOf } from '../src/utils/foodScan.js';
import { en } from '../src/i18n/en.js';
import { bn } from '../src/i18n/bn.js';
import { ar } from '../src/i18n/ar.js';

const rice = { id: 0, name: ' Rice ', amount: 150, unit: 'gram', caloriesPer100: 130, proteinPer100: 2.7, carbsPer100: 28, fatPer100: 0.3 };
const tea = { id: 1, name: 'Tea', amount: '200', unit: 'ml', caloriesPer100: 40, proteinPer100: 1, carbsPer100: 6, fatPer100: 1.2 };

test('a portion follows its amount, also while it is being typed', () => {
  assert.deepEqual(portionOf(rice), { calories: 195, protein: 4.1, carbs: 42, fat: 0.5 });
  assert.equal(portionOf({ ...rice, amount: '300' }).calories, 390);
  assert.equal(portionOf({ ...rice, amount: '' }).calories, 0);
});

test('the total is the sum of the portions shown', () => {
  assert.deepEqual(totalOf([rice, tea]), { calories: 275, protein: 6.1, carbs: 54, fat: 2.9 });
});

test('a food needs a name and an amount before it can be added', () => {
  assert.equal(isReady(rice), true);
  for (const bad of [{ amount: '' }, { amount: '0' }, { amount: '-5' }, { name: ' ' }]) assert.equal(isReady({ ...rice, ...bad }), false);
});

test('the log entry has the portion, and nothing that changes the food library', () => {
  assert.deepEqual(toMeal(rice, '2026-12-26', 'Lunch'), {
    date: '2026-12-26',
    mealType: 'Lunch',
    items: [{ name: 'Rice', quantity: 150, unit: 'gram', calories: 195, protein: 4.1, carbs: 42, fat: 0.5 }],
  });
});

test('every language has all scanner texts', () => {
  for (const lang of [bn, ar]) assert.deepEqual(Object.keys(lang.foodScan), Object.keys(en.foodScan));
});
