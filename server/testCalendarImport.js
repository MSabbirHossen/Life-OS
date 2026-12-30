// Verifies importing Google Calendar events against an in-memory database.
// Standalone script: node server/testCalendarImport.js
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

process.env.VERCEL = '1'; // server.js must not start its own listener
process.env.JWT_SECRET = 'calendar-import-test';

const mongod = await MongoMemoryServer.create();
await mongoose.connect(mongod.getUri());
const { default: app } = await import('./server.js');
const { User } = await import('./models/User.js');
const { CalendarEvent } = await import('./models/CalendarEvent.js');
await CalendarEvent.init();
const server = app.listen(0, '127.0.0.1');
await new Promise((r) => server.once('listening', r));

const sessionFor = async (email) => {
  const user = await User.create({ name: 'Tester', email });
  const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET);
  return async (method, path, body, auth = `Bearer ${token}`) => {
    const res = await fetch(`http://127.0.0.1:${server.address().port}/api/calendar${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', ...(auth && { Authorization: auth }) },
      body: body && JSON.stringify(body),
    });
    return { status: res.status, data: await res.json() };
  };
};
const a = await sessionFor('a@example.com');
const b = await sessionFor('b@example.com');
const event = (googleId, more = {}) => ({
  googleCalendar: 'main', googleId, title: googleId, allDay: false, startDate: '2026-12-26', startTime: '10:00',
  endDate: '2026-12-26', endTime: '11:00', repeat: 'none', repeatDays: [], repeatUntil: '', skipDates: [],
  reminderMinutes: 10, color: 'teal', location: '', notes: '', ...more,
});
const titles = async () => (await CalendarEvent.find().sort({ title: 1 }).lean()).map((e) => e.title);
const check = async (name, fn) => {
  await fn();
  console.log(`✓ ${name}`);
};
const from = '2025-12-26';

try {
  await check('needs an account', async () => {
    assert.equal((await a('POST', '/import', { run: '1', events: [] }, null)).status, 401);
    assert.equal((await a('POST', '/import/finish', { run: '1', calendars: [], from }, null)).status, 401);
  });
  await check('adds events and leaves out broken ones', async () => {
    const events = [event('one'), event('two', { repeat: 'weekly' }), event('three'), event('old', { startDate: '2020-01-01', endDate: '2020-01-01' }), event('bad', { startDate: '2026-02-30' }), { title: 'no id' }, null];
    const { data } = await a('POST', '/import', { run: '1', events });
    assert.deepEqual(data, { added: 4, updated: 0, kept: 0, skipped: 3 });
  });
  await check('adds nothing twice', async () => {
    const { data } = await a('POST', '/import', { run: '2', events: [event('one'), event('one'), event('two', { repeat: 'weekly' }), event('three')] });
    assert.deepEqual(data, { added: 0, updated: 0, kept: 0, skipped: 0 });
    assert.equal(await CalendarEvent.countDocuments(), 4);
  });
  await check('takes over changes from Google, but never over the user\'s own', async () => {
    const three = await CalendarEvent.findOne({ title: 'three' });
    assert.equal((await a('PUT', `/events/${three._id}`, { title: 'three, mine' })).status, 200);
    const { data } = await a('POST', '/import', { run: '3', events: [event('one', { title: 'one, new' }), event('three', { title: 'three, new' })] });
    assert.deepEqual(data, { added: 0, updated: 1, kept: 1, skipped: 0 });
    assert.deepEqual(await titles(), ['old', 'one, new', 'three, mine', 'two']);
  });
  await check('removes what is gone from Google, except old days and the user\'s own', async () => {
    await a('POST', '/events', event('own'));
    const { data } = await a('POST', '/import/finish', { run: '3', calendars: ['main'], from });
    assert.equal(data.removed, 1);
    await a('POST', '/import/finish', { run: '4', calendars: ['other'], from });
    assert.deepEqual(await titles(), ['old', 'one, new', 'own', 'three, mine']);
  });
  await check('keeps accounts apart', async () => {
    assert.equal((await b('POST', '/import', { run: '5', events: [event('one')] })).data.added, 1);
    assert.equal((await b('POST', '/import/finish', { run: '6', calendars: ['main'], from })).data.removed, 1);
    assert.equal(await CalendarEvent.countDocuments(), 4);
  });
  await check('refuses requests it cannot read', async () => {
    for (const body of [{}, { run: '7' }, { run: { $ne: 1 }, events: [] }, { run: '7', events: Array(501).fill({}) }]) {
      assert.equal((await a('POST', '/import', body)).status, 400);
    }
    for (const body of [{}, { run: { $gt: '' }, calendars: ['main'], from }, { run: '7', calendars: [{ $ne: '' }], from }, { run: '7', calendars: ['main'] }]) {
      assert.equal((await a('POST', '/import/finish', body)).status, 400);
    }
  });
  await check('one failed double import still leaves one event', async () => {
    await Promise.all(['8', '9'].map((run) => a('POST', '/import', { run, events: [event('same')] })));
    assert.equal(await CalendarEvent.countDocuments({ title: 'same' }), 1);
  });
  await check('marks events as done', async () => {
    const list = async () => (await a('GET', '/events?from=2026-12-01&to=2027-01-31')).data;
    const idOf = async (title) => (await CalendarEvent.findOne({ title }))._id;
    const done = async (id, date, as = a) => (await as('POST', `/events/${id}/done`, { date })).status;

    // One made here is deleted; one from Google stays hidden after an import.
    const own = await idOf('own');
    assert.equal(await done(own, '2026-12-26', b), 404);
    assert.equal(await done(own, 'today'), 400);
    assert.equal(await done(own, '2026-12-26'), 200);
    assert.equal(await CalendarEvent.findById(own), null);
    const same = await idOf('same');
    assert.equal(await done(same, '2026-12-26'), 200);
    assert.equal((await a('POST', '/import', { run: '10', events: [event('same')] })).data.kept, 0);
    assert.ok(!(await list()).some((e) => e.title === 'same'));
    // Moved to another day in Google: it is shown again.
    await a('POST', '/import', { run: '11', events: [event('same', { startDate: '2026-12-30', endDate: '2026-12-30' })] });
    assert.ok((await list()).some((e) => e.title === 'same'));

    const { data: daily } = await a('POST', '/events', event('x', { title: 'daily', repeat: 'daily' }));
    await Promise.all(['2026-12-26', '2026-12-27', '2026-12-27'].map((d) => done(daily._id, d)));
    assert.deepEqual((await list()).find((e) => e.title === 'daily').doneDates.sort(), ['2026-12-26', '2026-12-27']);
  });
  console.log('All calendar import checks passed');
} catch (err) {
  console.error('✗', err);
  process.exitCode = 1;
} finally {
  server.close();
  await mongoose.disconnect();
  await mongod.stop();
}
