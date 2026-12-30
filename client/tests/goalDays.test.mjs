import { test } from 'node:test';
import assert from 'node:assert/strict';
import { goalDays } from '../../server/utils/habitPlan.js';

const habit = (_id, more = {}) => ({ _id, targetFrequency: 'daily', customDays: [], createdAt: '2026-01-01T00:00:00Z', ...more });
const log = (habitId, date) => ({ habitId, date });
// 27 December 2026 is a Sunday.

test('a day counts in full only when every habit due that day is done', () => {
  const habits = [habit('a'), habit('b')];
  assert.equal(goalDays(habits, []), 0);
  assert.equal(goalDays(habits, [log('a', '2026-12-27')]), 0.5);
  assert.equal(goalDays(habits, [log('a', '2026-12-27'), log('b', '2026-12-27'), log('a', '2026-12-28')]), 1.5);
});

test('habits that are not due that day do not hold the goal back', () => {
  const on = [log('a', '2026-12-27')];
  assert.equal(goalDays([habit('a'), habit('b', { targetFrequency: 'custom', customDays: ['Mon'] })], on), 1);
  assert.equal(goalDays([habit('a'), habit('b', { targetFrequency: 'custom', customDays: ['Sun'] })], on), 0.5);
  assert.equal(goalDays([habit('a'), habit('b', { targetFrequency: 'weekly' })], on), 1);
  assert.equal(goalDays([habit('a'), habit('b', { createdAt: '2026-12-28T10:00:00Z' })], on), 1);
  assert.equal(goalDays([habit('a'), habit('b', { archived: true })], on), 1);
});
