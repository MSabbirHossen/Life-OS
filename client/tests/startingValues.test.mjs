import test from 'node:test';
import assert from 'node:assert/strict';
import { fastTypeFor, mealTypeFor, recentOf, timeSpanFor } from '../src/utils/startingValues.js';
import { clearTimer, readTimer, startTimer, timerSpan } from '../src/utils/timer.js';
import { hijriParts } from '../src/utils/hijri.js';

const at = (h, m = 0) => new Date(2026, 11, 30, h, m);
const today = '2026-12-30';

test('a meal starts as the one of this hour', () => {
  const kinds = { 7: 'Breakfast', 11: 'Lunch', 13: 'Lunch', 16: 'Snack', 20: 'Dinner', 1: 'Dinner' };
  for (const [hour, kind] of Object.entries(kinds)) assert.equal(mealTypeFor(today, [], at(Number(hour))), kind, hour);
});

test('on another day it is the first meal not written yet', () => {
  assert.equal(mealTypeFor('2026-12-20', [], at(20)), 'Breakfast');
  assert.equal(mealTypeFor('2026-12-20', [{ mealType: 'Breakfast' }], at(20)), 'Lunch');
});

test('a fast is named after its day', () => {
  // Every day of two years, checked against its own Hijri date.
  for (let i = 0; i < 730; i++) {
    const d = new Date(2026, 0, 1 + i);
    const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const { day, month } = hijriParts(date);
    const type = fastTypeFor(date);
    assert.equal(type === 'ramadan', month === 9, date);
    assert.equal(type === 'arafah', month === 12 && day === 9, date);
    assert.equal(type === 'ashura', month === 1 && (day === 9 || day === 10), date);
    if (month === 12 && day === 13) assert.notEqual(type, 'ayyam_al_beed', date);
  }
  assert.equal(fastTypeFor('2026-12-31'), 'sunnah_mon_thu');
  assert.equal(fastTypeFor('2026-12-30'), 'nafl');
});

test('recent entries: the newest of each kind', () => {
  const list = [
    { id: 1, name: 'Rice', createdAt: '2026-12-01' },
    { id: 2, name: 'Egg', createdAt: '2026-12-03' },
    { id: 3, name: 'Rice', createdAt: '2026-12-02' },
    { id: 4, name: '', createdAt: '2026-12-04' },
  ];
  assert.deepEqual(recentOf(list, (e) => e.name).map((e) => e.id), [2, 3]);
  assert.equal(recentOf(list, (e) => e.name, 1).length, 1);
});

test('time today runs from the last entry until now', () => {
  assert.deepEqual(timeSpanFor(today, [{ endTime: '10:30' }, { endTime: '09:00' }], at(12, 5)), { startTime: '10:30', endTime: '12:05' });
  assert.deepEqual(timeSpanFor(today, [{ endTime: '06:00' }], at(15)), { startTime: '14:00', endTime: '15:00' });
  assert.deepEqual(timeSpanFor(today, [{ endTime: '18:00' }], at(15)), { startTime: '14:00', endTime: '15:00' });
  assert.deepEqual(timeSpanFor(today, [], at(0, 20)), { startTime: '00:00', endTime: '00:20' });
  assert.deepEqual(timeSpanFor('2026-12-20', [{ endTime: '23:30' }], at(12)), { startTime: '23:30', endTime: '00:30' });
});

const storage = () => {
  const data = {};
  return { getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = v; }, removeItem: (k) => { delete data[k]; } };
};

test('a timer is kept until it is cleared, for its own account', () => {
  const s = storage();
  assert.equal(readTimer(s, 'a'), null);
  startTimer(s, '/study', 'a', 1000);
  assert.equal(readTimer(s, 'a').page, '/study');
  assert.equal(readTimer(s, 'b'), null);
  clearTimer(s);
  assert.equal(readTimer(s, 'a'), null);
  s.setItem('lifeos_timer', 'broken');
  assert.equal(readTimer(s, 'a'), null);
});

test('a stopped timer fills in the form', () => {
  const span = (from, to) => timerSpan({ startedAt: from.getTime() }, to.getTime());
  assert.deepEqual(span(at(9), at(10, 15)), { date: today, startTime: '09:00', endTime: '10:15', minutes: 75 });
  assert.equal(span(at(9), new Date(2026, 11, 30, 9, 0, 5)).minutes, 1);
  assert.deepEqual(span(at(23, 30), new Date(2026, 11, 31, 0, 30)), { date: today, startTime: '23:30', endTime: '00:30', minutes: 60 });
  assert.equal(span(at(9), new Date(2027, 0, 1, 9)).endTime, '');
});
