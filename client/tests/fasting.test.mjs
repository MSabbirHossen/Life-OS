import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fastResult, goalEnd, isTooLong, isValidEnd } from '../src/utils/fasting.js';
import { fastResult as serverResult } from '../../server/utils/fasting.js';
import { isPrayed } from '../src/utils/prayerLog.js';

const startTime = '2026-09-28T14:00:00.000Z';
const after = (h) => new Date(new Date(startTime).getTime() + h * 3600000).toISOString();

test('app and server judge a fast the same way', () => {
  for (const [h, status] of [[1, 'early_ended'], [4, 'partial'], [12.8, 'completed'], [2110, 'completed']]) {
    const fast = { startTime, endTime: after(h), targetHours: 16 };
    assert.equal(fastResult(fast).status, status);
    assert.deepEqual(fastResult(fast), serverResult(fast));
  }
});

test('asks for the real end only when a fast ran far past its goal', () => {
  assert.equal(isTooLong({ startTime, endTime: after(20), targetHours: 16 }), false);
  assert.equal(isTooLong({ startTime, endTime: after(28), targetHours: 16 }), false);
  assert.equal(isTooLong({ startTime, endTime: after(29), targetHours: 16 }), true);
  assert.equal(isTooLong({ startTime, endTime: after(72), targetHours: 72 }), false);
  assert.equal(goalEnd({ startTime, targetHours: 16 }).toISOString(), after(16));
});

test('an end must come after the start and not in the future', () => {
  assert.equal(isValidEnd(startTime, after(16), after(50)), true);
  assert.equal(isValidEnd(startTime, after(51), after(50)), false);
  assert.equal(isValidEnd(startTime, after(-1), after(50)), false);
  assert.equal(isValidEnd(startTime, '', after(50)), false);
});

test('a prayer taken back does not count as prayed', () => {
  assert.deepEqual(['onTime', 'jamaah', 'late', 'qada'].map(isPrayed), [true, true, true, true]);
  assert.deepEqual(['pending', 'unlogged', 'missed', undefined].map(isPrayed), [false, false, false, false]);
});
