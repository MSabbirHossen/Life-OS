import test from 'node:test';
import assert from 'node:assert/strict';
import { groupByDay, nearDay } from '../src/utils/logGroups.js';

test('entries are grouped by day, in the order they come', () => {
  const groups = groupByDay([{ id: 1, date: '2026-12-27' }, { id: 2, date: '2026-12-27T09:00:00Z' }, { id: 3, date: '2026-12-25' }, { id: 4, date: '2026-12-27' }]);
  assert.deepEqual(groups.map((g) => [g.date, g.items.map((i) => i.id)]), [['2026-12-27', [1, 2, 4]], ['2026-12-25', [3]]]);
});

test('entries without a date stay in the list', () => {
  assert.deepEqual(groupByDay([{ id: 1 }]), [{ date: '', items: [{ id: 1 }] }]);
});

test('today and yesterday are named, across months and years', () => {
  assert.equal(nearDay('2026-12-27', '2026-12-27'), 'today');
  assert.equal(nearDay('2026-12-31', '2027-01-01'), 'yesterday');
  assert.equal(nearDay('2026-12-25', '2026-12-27'), null);
  assert.equal(nearDay('2026-12-28', '2026-12-27'), null);
  assert.equal(nearDay('', '2026-12-27'), null);
});
