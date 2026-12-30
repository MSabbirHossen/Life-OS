// The same day must give the same numbers on every page.
// Standalone script: node server/testMatchingNumbers.js
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

process.env.VERCEL = '1'; // server.js must not start its own listener
process.env.JWT_SECRET = 'matching-numbers-test';

const mongod = await MongoMemoryServer.create();
await mongoose.connect(mongod.getUri());
const { default: app } = await import('./server.js');
const { User } = await import('./models/User.js');
const { SalahLog } = await import('./models/SalahLog.js');
const { studyFromTime } = await import('./utils/studyTime.js');
const server = app.listen(0, '127.0.0.1');
await new Promise((r) => server.once('listening', r));

const sessionFor = async (email) => {
  const user = await User.create({ name: 'Tester', email });
  const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET);
  return async (method, path, body) => {
    const res = await fetch(`http://127.0.0.1:${server.address().port}/api${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: body && JSON.stringify(body),
    });
    return { status: res.status, data: await res.json() };
  };
};
const a = await sessionFor('a@example.com');
const b = await sessionFor('b@example.com');
const check = async (name, fn) => {
  await fn();
  console.log(`✓ ${name}`);
};
const date = '2026-12-20';
const today = async () => (await a('GET', `/dashboard/summary?date=${date}`)).data.summary;

try {
  await check('taking a prayer back removes it', async () => {
    await a('POST', '/islamic/salah', { date, salah: 'Fajr', status: 'onTime' });
    await a('POST', '/islamic/salah', { date, salah: 'Dhuhr', status: 'onTime' });
    assert.equal((await a('POST', '/islamic/salah', { date, salah: 'Dhuhr', status: 'pending' })).status, 200);
    assert.equal(await SalahLog.countDocuments(), 1);
    assert.equal((await a('GET', `/islamic/salah?date=${date}`)).data.length, 1);
    assert.equal((await today()).salah.completedCount, 1);
  });

  await check('study from the Time page counts once', async () => {
    const day = '2026-12-01';
    const s = (startTime, endTime, durationMinutes) => ({ date: day, startTime, endTime, durationMinutes });
    const l = (...args) => ({ ...s(...args), category: 'Study' });
    const minutes = (sessions, logs) => studyFromTime(sessions, logs).reduce((sum, x) => sum + x.studyMinutes, 0);
    assert.equal(minutes([], [l('09:00', '10:00', 60)]), 60);
    assert.equal(minutes([s('09:00', '10:00', 60)], [l('09:00', '10:00', 60)]), 0);
    assert.equal(minutes([s('09:30', '10:30', 60)], [l('09:00', '11:00', 120)]), 60);
    assert.equal(minutes([s('', '', 45)], [l('09:00', '09:45', 45)]), 0);
    assert.equal(minutes([s('', '', 45)], [l('09:00', '09:45', 45), l('12:00', '12:45', 45)]), 45);
    assert.equal(minutes([s('', '', 45)], [l('09:00', '10:00', 60)]), 60);
    assert.equal(minutes([s('23:30', '00:30', 60)], [l('23:00', '00:30', 90)]), 30);
    assert.equal(minutes([{ ...s('', '', 45), date: '2026-12-02' }], [l('', '', 45)]), 45);
    assert.equal(minutes([], [{ ...l('09:00', '10:00', 60), category: 'Work' }]), 0);
  });

  await check('Today and the Study page agree', async () => {
    await a('POST', '/study', { date, subject: 'Arabic', startTime: '09:00', endTime: '10:00', durationMinutes: 60 });
    await a('POST', '/time-tracker', { date, category: 'Study', title: 'Arabic', startTime: '09:00', endTime: '10:00' });
    await a('POST', '/time-tracker', { date, category: 'Study', title: 'Maths', startTime: '14:00', endTime: '14:30' });
    await a('POST', '/time-tracker', { date, category: 'Work', title: 'Job', startTime: '15:00', endTime: '16:00' });
    const { study } = await today();
    const own = (await a('GET', `/study?date=${date}`)).data;
    const extra = (await a('GET', `/study/from-time?date=${date}`)).data;
    assert.deepEqual(extra.map((x) => [x.title, x.studyMinutes]), [['Maths', 30]]);
    assert.equal(study.totalMinutes, 90);
    assert.equal(study.sessionsCount, own.length + extra.length);
    assert.deepEqual((await b('GET', `/study/from-time?date=${date}`)).data, []);
    assert.equal((await a('GET', '/study/from-time')).status, 400);
  });

  await check('a fast left running can be corrected', async () => {
    const record = (startTime, endTime, day) => a('POST', '/fasting/record', { targetHours: 16, startTime, endTime, date: day });
    await record('2026-11-30T14:00:00Z', '2026-12-01T06:00:00Z', '2026-12-01');
    const { data } = await record('2026-10-01T14:00:00Z', '2026-12-20T14:00:00Z', '2026-12-20');
    assert.equal(data.stats.totalHoursFasted, 1936);
    const { id } = data.entry;

    const wrong = await a('PUT', `/fasting/history/${id}`, { endTime: '2026-09-30T00:00:00Z' });
    assert.equal(wrong.status, 400);
    assert.equal((await a('PUT', `/fasting/history/${id}`, { endTime: '2999-01-01T00:00:00Z' })).status, 400);
    assert.equal((await b('PUT', `/fasting/history/${id}`, { endTime: '2026-10-02T06:00:00Z' })).status, 404);
    assert.equal((await a('GET', '/fasting')).data.stats.totalHoursFasted, 1936);

    const fixed = (await a('PUT', `/fasting/history/${id}`, { endTime: '2026-10-01T20:00:00Z', date: '2026-10-02' })).data;
    assert.equal(fixed.stats.totalHoursFasted, 22);
    assert.equal(fixed.stats.completedCount, 1);
    assert.equal(fixed.stats.partialCount, 1);
    assert.equal(fixed.stats.lastCompletedDate, '2026-12-01');
    const entry = fixed.history.find((f) => f.id === id);
    assert.equal(entry.actualHours, 6);
    assert.equal(entry.endChecked, true);
    assert.equal(entry.date, '2026-10-02');
  });

  console.log('\nAll matching-number checks passed');
} finally {
  server.close();
  await mongoose.disconnect();
  await mongod.stop();
}
