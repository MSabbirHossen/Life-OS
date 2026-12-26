import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clockAt, draftFromIcs, draftFromRequest, readRepeat } from '../src/utils/outsideEvents.js';
import { listCalendars, readCalendars, saveImport } from '../src/utils/googleCalendar.js';
import { occurrencesBetween } from '../src/utils/calendar.js';
import { readEvent } from '../../server/utils/calendarEvents.js';

const ZONE = 'Asia/Riyadh';
const start = { startDate: '2026-12-02', startTime: '17:00' }; // a Wednesday
const repeat = (...lines) => readRepeat(lines, start, ZONE);

test('repeat rules Life OS has are read', () => {
  assert.deepEqual(repeat('RRULE:FREQ=DAILY'), { repeat: 'daily', repeatDays: [], repeatUntil: '', skipDates: [] });
  assert.deepEqual(repeat('RRULE:FREQ=WEEKLY;WKST=SU;BYDAY=SA,MO,WE').repeatDays, [1, 3, 6]);
  assert.equal(repeat('RRULE:FREQ=WEEKLY').repeatDays[0], 3);
  assert.equal(repeat('RRULE:FREQ=DAILY;BYDAY=MO,TU,WE,TH,FR').repeat, 'weekly');
  assert.equal(repeat('RRULE:FREQ=MONTHLY;BYMONTHDAY=2').repeat, 'monthly');
  assert.equal(repeat('RRULE:FREQ=YEARLY').repeat, 'yearly');
  assert.equal(repeat('FREQ=DAILY').repeat, 'daily');
});

test('repeat rules Life OS lacks are turned down', () => {
  for (const rule of ['FREQ=WEEKLY;INTERVAL=2', 'FREQ=MONTHLY;BYDAY=1WE', 'FREQ=MONTHLY;BYMONTHDAY=-1', 'FREQ=WEEKLY;BYDAY=MO', 'FREQ=HOURLY', 'FREQ=YEARLY;BYMONTH=3', 'FREQ=MONTHLY;BYDAY=WE;BYSETPOS=1']) {
    assert.equal(repeat(`RRULE:${rule}`), null, rule);
  }
  assert.equal(repeat('RRULE:FREQ=DAILY', 'RDATE:20270101T140000Z'), null);
});

test('the end of a repeat is its last day', () => {
  assert.equal(repeat('RRULE:FREQ=DAILY;UNTIL=20261231T205959Z').repeatUntil, '2026-12-31');
  // Ends at 13:00 in Riyadh, before that day's 17:00.
  assert.equal(repeat('RRULE:FREQ=DAILY;UNTIL=20261231T100000Z').repeatUntil, '2026-12-30');
  assert.equal(repeat('RRULE:FREQ=DAILY;UNTIL=20261231').repeatUntil, '2026-12-31');
  assert.equal(repeat('RRULE:FREQ=DAILY;COUNT=3').repeatUntil, '2026-12-04');
  assert.equal(repeat('RRULE:FREQ=WEEKLY;BYDAY=MO,WE;COUNT=4').repeatUntil, '2026-12-14');
  assert.equal(repeat('RRULE:FREQ=YEARLY;COUNT=5').repeatUntil, '2030-12-02');
  assert.deepEqual(repeat('RRULE:FREQ=DAILY', 'EXDATE;TZID=America/New_York:20261205T220000').skipDates, ['2026-12-06']);
});

/* ---------- Google ---------- */

const at = (date, time, offset = '+03:00') => ({ dateTime: `${date}T${time}:00${offset}`, timeZone: ZONE });
const main = [
  { id: 'dentist', iCalUID: 'dentist@g', summary: 'Dentist', start: at('2026-12-26', '16:00'), end: at('2026-12-26', '16:45'), colorId: '11', location: 'Clinic', description: '<p>Bring&nbsp;the <b>X-ray</b></p>', reminders: { useDefault: true } },
  { id: 'trip', iCalUID: 'trip@g', summary: 'Trip', start: { date: '2026-12-24' }, end: { date: '2026-12-29' }, reminders: { useDefault: false, overrides: [{ method: 'popup', minutes: 900 }] } },
  { id: 'class', iCalUID: 'class@g', summary: 'Class', start: at('2026-12-02', '17:00'), end: at('2026-12-02', '18:30'), recurrence: ['RRULE:FREQ=WEEKLY;BYDAY=WE'] },
  { id: 'class_moved', iCalUID: 'class@g', summary: 'Class', recurringEventId: 'class', originalStartTime: at('2026-12-09', '17:00'), start: at('2026-12-10', '09:00'), end: at('2026-12-10', '10:00') },
  { id: 'class_off', recurringEventId: 'class', status: 'cancelled', originalStartTime: at('2026-12-16', '17:00') },
  { id: 'pay', iCalUID: 'pay@g', summary: 'Pay', start: at('2026-12-04', '09:00'), end: at('2026-12-04', '09:30'), recurrence: ['RRULE:FREQ=MONTHLY;BYDAY=1FR'] },
  // The same rule moves by an hour in Riyadh when New York changes its clocks.
  { id: 'call', iCalUID: 'call@g', summary: 'Call', start: { dateTime: '2026-12-07T10:00:00-05:00', timeZone: 'America/New_York' }, end: { dateTime: '2026-12-07T11:00:00-05:00' }, recurrence: ['RRULE:FREQ=WEEKLY;BYDAY=MO'] },
  { id: 'call_x', iCalUID: 'call@g', recurringEventId: 'call', originalStartTime: at('2026-12-14', '18:00'), start: at('2026-12-14', '19:00'), end: at('2026-12-14', '20:00') },
  { id: 'no', iCalUID: 'no@g', summary: 'Declined', start: at('2026-12-26', '10:00'), end: at('2026-12-26', '11:00'), attendees: [{ self: true, responseStatus: 'declined' }] },
  { id: 'office', iCalUID: 'office@g', eventType: 'workingLocation', start: { date: '2026-12-26' }, end: { date: '2026-12-27' } },
  { id: 'blank', iCalUID: 'blank@g', start: at('2026-12-27', '23:30'), end: at('2026-12-28', '00:30') },
];
const days = {
  pay: [{ id: 'pay_1', summary: 'Pay', start: at('2026-12-04', '09:00'), end: at('2026-12-04', '09:30') }, { id: 'pay_2', summary: 'Pay', start: at('2027-01-01', '09:00'), end: at('2027-01-01', '09:30') }],
  call: [{ id: 'call_x', summary: 'Call', start: at('2026-12-14', '19:00'), end: at('2026-12-14', '20:00') }],
};
const reply = (json, status = 200) => ({ ok: status < 400, status, json: async () => json });
const google = async (url, { headers }) => {
  assert.equal(headers.Authorization, 'Bearer token');
  const { pathname, searchParams } = new URL(url);
  if (pathname.endsWith('/calendarList')) {
    return reply({ items: [
      { id: 'hol', summary: 'Holidays', accessRole: 'reader', backgroundColor: '#0B8043' },
      { id: 'me@x', summary: 'Me', primary: true, accessRole: 'owner', backgroundColor: '#8E24AA', timeZone: ZONE, defaultReminders: [{ method: 'popup', minutes: 25 }, { method: 'email', minutes: 5 }] },
      { id: 'work', summary: 'Work', accessRole: 'owner' },
    ] });
  }
  const id = /events\/([^/]+)\/instances$/.exec(pathname)?.[1];
  if (id) return reply({ items: days[id] });
  if (pathname.includes('/work/')) return reply({ items: [main[0], { ...main[0], id: 'w', iCalUID: 'w@g', summary: 'Work only' }] });
  // Two pages.
  return searchParams.get('pageToken') ? reply({ items: main.slice(4) }) : reply({ items: main.slice(0, 4), nextPageToken: 'next' });
};
const options = { today: '2026-12-26', timeZone: ZONE, untitled: '(No title)', reminders: true, fetcher: google };

test('Google events become Life OS events', async () => {
  const calendars = await listCalendars('token', google);
  assert.deepEqual(calendars.map((c) => [c.id, c.chosen]), [['me@x', true], ['work', true], ['hol', false]]);
  assert.equal(calendars[0].color, 'purple');

  const { events } = await readCalendars('token', calendars.filter((c) => c.chosen), options);
  const find = (id) => events.find((e) => e.googleId === id);
  assert.deepEqual(events.map((e) => e.googleId).sort(), ['blank', 'call_x', 'class', 'class_moved', 'dentist', 'pay_1', 'pay_2', 'trip', 'w']);
  for (const e of events) assert.equal(readEvent(e).error, undefined, e.title);

  const dentist = find('dentist');
  assert.deepEqual([dentist.startDate, dentist.startTime, dentist.endTime, dentist.color, dentist.notes, dentist.reminderMinutes], ['2026-12-26', '16:00', '16:45', 'coral', 'Bring the X-ray', 30]);
  assert.deepEqual([find('trip').endDate, find('trip').allDay, find('trip').reminderMinutes], ['2026-12-28', true, 1440]);
  assert.equal(find('blank').title, '(No title)');
  assert.equal(find('blank').endDate, '2026-12-28');

  const shown = occurrencesBetween([find('class'), find('class_moved')].map((e, i) => ({ ...e, _id: i })), '2026-12-01', '2026-12-31').map((o) => o.start);
  assert.deepEqual(shown, ['2026-12-02', '2026-12-10', '2026-12-23', '2026-12-30']);
});

test('without reminders none are set', async () => {
  const { events } = await readCalendars('token', [{ id: 'me@x', color: 'indigo', defaultReminders: [] }], { ...options, reminders: false });
  assert.ok(events.every((e) => e.reminderMinutes === null));
});

test('a failure says what is wrong', async () => {
  const failing = (status, reason) => () => reply({ error: { message: 'x', errors: [{ reason }] } }, status);
  await assert.rejects(listCalendars('token', failing(401, 'authError')), { code: 'expired' });
  await assert.rejects(listCalendars('token', failing(403, 'accessNotConfigured')), { code: 'notEnabled' });
  await assert.rejects(listCalendars('token', failing(403, 'insufficientPermissions')), { code: 'denied' });
  await assert.rejects(listCalendars('token', async () => { throw new TypeError('offline'); }), { code: 'offline' });
});

test('events are saved in parts, and finished only after the last', async () => {
  const calls = [];
  const post = async (url, body) => {
    calls.push([url, body.events?.length]);
    return url.endsWith('finish') ? { removed: 2 } : { added: body.events.length, updated: 0, kept: 0, skipped: 0 };
  };
  const events = Array.from({ length: 450 }, () => ({ title: 'x' }));
  const total = await saveImport(post, { events, from: '2025-12-26' }, [{ id: 'a' }]);
  assert.deepEqual(calls, [['/calendar/import', 200], ['/calendar/import', 200], ['/calendar/import', 50], ['/calendar/import/finish', undefined]]);
  assert.deepEqual([total.added, total.removed], [450, 2]);

  calls.length = 0;
  await assert.rejects(saveImport(async (url) => { calls.push(url); throw new Error('down'); }, { events, from: '2025-12-26' }, []));
  assert.deepEqual(calls, ['/calendar/import']);
});

/* ---------- Other apps ---------- */

test('an event from another Android app fills the form', () => {
  const begin = Date.parse('2026-12-28T10:00:00+03:00');
  assert.deepEqual(draftFromRequest({ title: ' Flight ', location: 'JED', begin, end: begin + 7200000 }, ZONE), {
    title: 'Flight', location: 'JED', notes: '', allDay: false, startDate: '2026-12-28', startTime: '10:00', endDate: '2026-12-28', endTime: '12:00',
  });
  assert.equal(draftFromRequest({ begin, end: 0 }, ZONE).endTime, '11:00');
  assert.deepEqual(draftFromRequest({ title: 'Idea', begin: 0 }, ZONE), { title: 'Idea', location: '', notes: '' });
  const utc = Date.parse('2026-12-28T00:00:00Z');
  const local = Date.parse('2026-12-28T00:00:00+03:00');
  for (const day of [utc, local]) {
    const d = draftFromRequest({ allDay: true, begin: day, end: day + 2 * 86400000 }, ZONE);
    assert.deepEqual([d.startDate, d.endDate], ['2026-12-28', '2026-12-29']);
    assert.equal(draftFromRequest({ allDay: true, begin: day, end: day }, ZONE).endDate, '2026-12-28');
  }
  assert.equal(draftFromRequest({ begin, rrule: 'FREQ=WEEKLY' }, ZONE).repeat, 'weekly');
  assert.equal(draftFromRequest({ begin, rrule: 'FREQ=WEEKLY;INTERVAL=2' }, ZONE).lostRepeat, true);
});

test('an .ics file fills the form', () => {
  const ics = (...lines) => ['BEGIN:VCALENDAR', 'BEGIN:VEVENT', ...lines, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  const { draft, count } = draftFromIcs(ics(
    'SUMMARY;LANGUAGE=en:Team\\, planning', 'DTSTART;TZID="America/New_York":20261228T090000', 'DTEND;TZID="America/New_York":20261228T100000',
    'DESCRIPTION:Line one\\nLine', '  two', 'LOCATION:Room 4', 'BEGIN:VALARM', 'DESCRIPTION:Alarm', 'TRIGGER:-PT10M', 'END:VALARM'
  ), ZONE);
  assert.equal(count, 1);
  assert.deepEqual(draft, {
    title: 'Team, planning', location: 'Room 4', notes: 'Line one\nLine two', allDay: false,
    startDate: '2026-12-28', startTime: '17:00', endDate: '2026-12-28', endTime: '18:00',
  });
  const day = draftFromIcs(ics('SUMMARY:Eid', 'DTSTART;VALUE=DATE:20270309', 'DTEND;VALUE=DATE:20270312'), ZONE).draft;
  assert.deepEqual([day.allDay, day.startDate, day.endDate], [true, '2027-03-09', '2027-03-11']);
  // A zone name only Outlook knows: the hours stay as written.
  assert.equal(draftFromIcs(ics('DTSTART;TZID=Arab Standard Time:20261228T233000', 'DURATION:PT1H'), ZONE).draft.endDate, '2026-12-29');
  assert.equal(draftFromIcs('hello', ZONE), null);
  assert.equal(draftFromIcs(ics('SUMMARY:No date'), ZONE), null);
});

test('midnight is 00:00', () => {
  assert.deepEqual(clockAt(Date.parse('2026-12-27T21:00:00Z'), ZONE), { date: '2026-12-28', time: '00:00' });
});
