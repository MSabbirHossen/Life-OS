import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addMonths, isDate, layoutDay, monthGrid, occurrencesBetween, onDay, isOver, planDelete, planDone, planEdit, layoutWeek, weekOf } from '../src/utils/calendar.js';
import { buildEventNotifications, syncEventReminders } from '../src/utils/eventReminders.js';
import { translations } from '../src/i18n/index.js';
import { readEvent } from '../../server/utils/calendarEvents.js';

const t = (key) => key;
const event = (over = {}) => ({
  _id: 'e', title: 'Class', allDay: false, startDate: '2026-12-24', endDate: '2026-12-24', startTime: '09:00', endTime: '10:00',
  repeat: 'none', repeatDays: [], repeatUntil: '', skipDates: [], reminderMinutes: null, ...over,
});
const starts = (events, from, to) => occurrencesBetween([].concat(events), from, to).map((o) => o.start);

test('months: full weeks, and short months keep their last day', () => {
  assert.equal(monthGrid('2026-12-24')[0], '2026-11-29');
  assert.equal(monthGrid('2026-12-24').at(-1), '2027-01-02');
  assert.equal(monthGrid('2026-02-10').length, 28);
  assert.equal(addMonths('2026-01-31', 1), '2026-02-28');
  assert.equal(addMonths('2026-01-15', -1), '2025-12-15');
  assert.equal(isDate('2026-02-30'), false);
});

test('repeating events fall on the right days', () => {
  assert.deepEqual(starts(event(), '2026-12-01', '2026-12-31'), ['2026-12-24']);
  assert.deepEqual(starts(event(), '2026-12-25', '2026-12-31'), []);
  const weekly = event({ repeat: 'weekly', repeatDays: [0, 4], repeatUntil: '2027-01-03', skipDates: ['2026-12-31'] });
  assert.deepEqual(starts(weekly, '2026-12-01', '2027-02-01'), ['2026-12-24', '2026-12-27', '2027-01-03']);
  const monthly = event({ startDate: '2026-01-31', endDate: '2026-01-31', repeat: 'monthly' });
  assert.deepEqual(starts(monthly, '2026-01-01', '2026-05-31'), ['2026-01-31', '2026-03-31', '2026-05-31']);
  const leap = event({ startDate: '2024-02-29', endDate: '2024-02-29', repeat: 'yearly' });
  assert.deepEqual(starts(leap, '2026-01-01', '2028-12-31'), ['2028-02-29']);
  assert.equal(starts(event({ repeat: 'daily' }), '2027-03-01', '2027-03-31').length, 31);
});

test('events that run past midnight show on both days, unless they end at midnight', () => {
  const night = occurrencesBetween([event({ startTime: '22:00', endDate: '2026-12-25', endTime: '02:00' })], '2026-12-25', '2026-12-25');
  assert.equal(onDay(night, '2026-12-25').length, 1);
  const late = occurrencesBetween([event({ startTime: '22:00', endDate: '2026-12-25', endTime: '00:00' })], '2026-12-24', '2026-12-25');
  assert.equal(onDay(late, '2026-12-24').length, 1);
  assert.equal(onDay(late, '2026-12-25').length, 0);
});

test('overlapping events share the width, others use all of it', () => {
  const day = occurrencesBetween([
    event({ _id: 'a' }),
    event({ _id: 'b', startTime: '09:30', endTime: '11:00' }),
    event({ _id: 'c', startTime: '10:00', endTime: '10:30' }),
    event({ _id: 'd', startTime: '11:00', endTime: '12:00' }),
    event({ _id: 'z', startTime: '23:55', endTime: '23:55' }),
  ], '2026-12-24', '2026-12-24');
  const placed = Object.fromEntries(layoutDay(day, '2026-12-24').map((x) => [x.occurrence.event._id, x]));
  assert.deepEqual(['a', 'b', 'c', 'd'].map((id) => [placed[id].column, placed[id].columns]), [[0, 2], [1, 2], [0, 2], [0, 1]]);
  assert.equal(placed.z.bottom, 1440);
});

const apply = (e, plan) => {
  const list = plan.remove ? [] : [{ ...e, ...plan.update }];
  if (plan.create) list.push({ ...event(), ...plan.create, _id: 'new' });
  return list;
};
const daily = event({ repeat: 'daily', repeatUntil: '2026-12-28' });
const form = (over) => ({ title: 'Class', allDay: false, startTime: '09:00', endTime: '10:00', repeat: 'daily', repeatDays: [], repeatUntil: '2026-12-28', ...over });

test('editing one, the following, or all days of a repeating event', () => {
  const moved = form({ startDate: '2026-12-26', endDate: '2026-12-26', startTime: '15:00', endTime: '16:00' });
  const one = apply(daily, planEdit(daily, 'this', '2026-12-26', moved));
  assert.deepEqual(starts(one, '2026-12-01', '2027-01-31'), ['2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27', '2026-12-28']);
  assert.equal(occurrencesBetween(one, '2026-12-26', '2026-12-26')[0].event.startTime, '15:00');
  const rest = apply(daily, planEdit(daily, 'following', '2026-12-26', moved));
  assert.deepEqual(occurrencesBetween(rest, '2026-12-01', '2027-01-31').map((o) => o.event.startTime), ['09:00', '09:00', '15:00', '15:00', '15:00']);
  const all = apply(daily, planEdit(daily, 'all', '2026-12-26', moved));
  assert.deepEqual(occurrencesBetween(all, '2026-12-01', '2027-01-31').map((o) => o.event.startTime), Array(5).fill('15:00'));
  const later = planEdit(event({ repeat: 'weekly', repeatDays: [4], skipDates: ['2027-01-07'] }), 'all', '2026-12-31',
    form({ repeat: 'weekly', repeatDays: [5], startDate: '2027-01-01', endDate: '2027-01-02' }));
  assert.deepEqual([later.update.startDate, later.update.endDate, later.update.skipDates], ['2026-12-25', '2026-12-26', ['2027-01-08']]);
});

test('deleting one, the following, or all days of a repeating event', () => {
  const left = (scope, date) => starts(apply(daily, planDelete(daily, scope, date)), '2026-12-01', '2027-01-31');
  assert.deepEqual(left('this', '2026-12-25'), ['2026-12-24', '2026-12-26', '2026-12-27', '2026-12-28']);
  assert.deepEqual(left('following', '2026-12-25'), ['2026-12-24']);
  assert.deepEqual(left('following', '2026-12-24'), []);
  assert.deepEqual(left('all', '2026-12-25'), []);
});

test('the phone is only given reminders that are still to come', async () => {
  const now = new Date(2026, 11, 24, 8, 55);
  const list = buildEventNotifications([
    event({ _id: 'a', reminderMinutes: 10 }),
    event({ _id: 'b', title: 'Later', startTime: '12:00', endTime: '13:00', reminderMinutes: 30, location: 'Room 2' }),
    event({ _id: 'c', title: 'Eid', allDay: true, startDate: '2026-12-26', endDate: '2026-12-26', reminderMinutes: 1440 }),
    event({ _id: 'd' }),
  ], now, 'en', t, true);
  assert.deepEqual(list.map((n) => [n.title, n.schedule.at.getTime()]), [
    ['Later', new Date(2026, 11, 24, 11, 30).getTime()],
    ['Eid', new Date(2026, 11, 25, 9, 0).getTime()],
  ]);
  assert.match(list[0].body, /12:00.*Room 2/);
  assert.match(list[1].body, /26/);
  assert.equal(buildEventNotifications([event({ repeat: 'daily', reminderMinutes: 0 })], now, 'en', t, true).length, 61);

  const pending = new Map([[1001, {}], [20005, {}]]);
  const plugin = {
    getPending: async () => ({ notifications: [...pending.keys()].map((id) => ({ id })) }),
    cancel: async ({ notifications }) => notifications.forEach((n) => pending.delete(n.id)),
    checkPermissions: async () => ({ display: 'granted' }),
    checkExactNotificationSetting: async () => ({ exact_alarm: 'granted' }),
    createChannel: async () => {},
    schedule: async ({ notifications }) => notifications.forEach((n) => pending.set(n.id, n)),
  };
  await syncEventReminders(plugin, [], 'en', t);
  assert.deepEqual([...pending.keys()], [1001]);
});

test('the server refuses broken events and tidies good ones', () => {
  const ok = { title: ' Class ', startDate: '2026-12-24', endDate: '2026-12-24', startTime: '09:00', endTime: '10:00' };
  assert.equal(readEvent(ok).event.title, 'Class');
  assert.equal(readEvent({ ...ok, repeat: 'weekly', repeatDays: [5] }).event.startDate, '2026-12-25');
  assert.equal(readEvent({ ...ok, userId: 'someone' }).event.userId, undefined);
  for (const bad of [
    { title: '' }, { title: { $gt: '' } }, { startDate: '2026-02-30' }, { endTime: '08:00' }, { startTime: '25:00' }, { repeat: 'hourly' },
    { color: 'red' }, { reminderMinutes: -5 }, { repeat: 'weekly', repeatDays: [9] }, { repeat: 'daily', repeatUntil: '2026-12-01' }, { endDate: '2028-12-24' },
  ]) assert.ok(readEvent({ ...ok, ...bad }).error, JSON.stringify(bad));
});

test('every calendar text exists in all languages', () => {
  const keys = (o, p = '') => Object.entries(o).flatMap(([k, v]) => (typeof v === 'object' ? keys(v, `${p}${k}.`) : [`${p}${k}`]));
  const en = keys(translations.en.calendar);
  for (const lang of ['bn', 'ar']) assert.deepEqual(keys(translations[lang].calendar), en, lang);
});

test('a week shows a long event as one bar and counts what does not fit', () => {
  const week = weekOf('2026-12-26'); // 20 to 26 December
  const all = (id, startDate, endDate) => ({ _id: id, title: id, allDay: true, startDate, endDate, startTime: '', endTime: '' });
  const timed = (id, startTime, endTime, endDate = '2026-12-26') => ({ _id: id, title: id, startDate: '2026-12-26', endDate, startTime, endTime });
  const list = occurrencesBetween(
    [timed('late', '18:00', '19:00'), all('trip', '2026-12-24', '2026-12-28'), timed('early', '08:00', '09:00'), all('before', '2026-12-18', '2026-12-20')],
    week[0],
    '2026-12-31'
  );
  const { items, hidden } = layoutWeek(list, week, 2);
  const find = (id) => items.find((i) => i.occurrence.event._id === id);

  assert.deepEqual(
    [find('trip').from, find('trip').to, find('trip').lane, find('trip').startsBefore, find('trip').endsAfter],
    [4, 6, 0, false, true]
  );
  assert.deepEqual([find('before').from, find('before').to, find('before').startsBefore], [0, 0, true]);
  assert.deepEqual([find('early').lane, find('early').bar], [1, false]);
  assert.equal(find('late'), undefined);
  assert.deepEqual(hidden, [0, 0, 0, 0, 0, 0, 1]);
});

test('an event that ends at midnight stays on its own day', () => {
  const week = weekOf('2026-12-23');
  const event = { _id: 'x', title: 'x', startDate: '2026-12-23', endDate: '2026-12-24', startTime: '22:00', endTime: '00:00' };
  const [item] = layoutWeek(occurrencesBetween([event], week[0], week[6]), week).items;
  assert.deepEqual([item.from, item.to, item.bar], [3, 3, false]);
});

test('a day marked as done leaves the calendar', () => {
  const once = { _id: 'a', title: 'a', startDate: '2026-12-24', endDate: '2026-12-24', startTime: '09:00', endTime: '10:00', repeat: 'none' };
  const daily = { ...once, _id: 'b', repeat: 'daily' };
  assert.deepEqual(planDone(once, '2026-12-24'), { remove: true });
  const after = { ...daily, ...planDone(daily, '2026-12-25').update };
  assert.deepEqual(occurrencesBetween([after], '2026-12-24', '2026-12-26').map((o) => o.start), ['2026-12-24', '2026-12-26']);
  assert.deepEqual(occurrencesBetween([{ ...once, doneDates: ['2026-12-24'] }], '2026-12-24', '2026-12-26'), []);
  // Moving the whole series moves its done days too.
  const moved = planEdit(after, 'all', '2026-12-26', { ...daily, startDate: '2026-12-27', endDate: '2026-12-27' });
  assert.deepEqual(moved.update.doneDates, ['2026-12-26']);
});

test('an event is over once its end has passed', () => {
  const now = new Date(2026, 11, 24, 10, 0);
  const at = (end, endTime, allDay = false) => isOver({ event: { allDay, endTime }, start: end, end }, now);
  assert.deepEqual([at('2026-12-24', '10:00'), at('2026-12-24', '10:01'), at('2026-12-23', '23:00'), at('2026-12-25', '01:00')], [true, false, true, false]);
  assert.deepEqual([at('2026-12-24', '', true), at('2026-12-25', '', true)], [true, false]);
});
