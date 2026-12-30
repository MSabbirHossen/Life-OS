// Habits that tick by themselves when a tracker entry is saved.
// Standalone script: node server/testAutoHabits.js
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

process.env.VERCEL = '1'; // server.js must not start its own listener
process.env.JWT_SECRET = 'auto-habits-test';

const mongod = await MongoMemoryServer.create();
await mongoose.connect(mongod.getUri());
const { default: app } = await import('./server.js');
const { User } = await import('./models/User.js');
const { HabitLog } = await import('./models/HabitLog.js');
await HabitLog.init();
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
    const data = await res.json();
    assert.ok(res.status < 400, `${method} ${path}: ${res.status} ${data.message}`);
    return data;
  };
};
const a = await sessionFor('a@example.com');
const b = await sessionFor('b@example.com');
const failures = [];
const logError = console.error;
console.error = (...args) => {
  if (String(args[0]).includes('Auto habits')) failures.push(args);
  logError(...args);
};
const check = async (name, fn) => {
  await fn();
  console.log(`✓ ${name}`);
};
const date = '2026-12-20';
const other = '2026-12-19';
const habit = async (name, autoFrom, more = {}) => (await a('POST', '/habits', { name, autoFrom, ...more }))._id;
const done = async (id, day = date) => (await a('GET', `/habits?date=${day}`)).find((h) => h._id === id).isCompletedToday;
const toggle = (id) => a('POST', `/habits/${id}/toggle`, { date });

try {
  await check('a prayer ticks its own habit, and all five the shared one', async () => {
    const fajr = await habit('Fajr', 'salah:Fajr');
    const all = await habit('All prayers', 'salah');
    const plain = await habit('Walk', '');
    const pray = (salah, status) => a('POST', '/islamic/salah', { date, salah, status });
    await pray('Fajr', 'jamaah');
    assert.deepEqual([await done(fajr), await done(all), await done(plain), await done(fajr, other)], [true, false, false, false]);
    for (const p of ['Dhuhr', 'Asr', 'Maghrib', 'Isha']) await pray(p, 'onTime');
    assert.equal(await done(all), true);
    await pray('Fajr', 'missed');
    assert.deepEqual([await done(fajr), await done(all)], [false, false]);
    await pray('Fajr', 'late');
    await pray('Fajr', 'pending');
    assert.equal(await done(fajr), false);
  });

  await check('Quran and hadith, also when an entry moves to another day', async () => {
    for (const [source, path, body] of [['quran', '/islamic/quran', { surah: 'Al-Mulk' }], ['hadith', '/islamic/hadith', { text: 'A hadith' }]]) {
      const id = await habit(source, source);
      const entry = await a('POST', path, { date, ...body });
      assert.equal(await done(id), true);
      await a('PUT', `${path}/${entry._id}`, { date: other });
      assert.deepEqual([await done(id), await done(id, other)], [false, true]);
      await a('DELETE', `${path}/${entry._id}`);
      assert.equal(await done(id, other), false);
    }
  });

  await check('study counts from both pages, once, from the least minutes', async () => {
    const id = await habit('Study', 'study', { autoMinutes: 60 });
    await a('POST', '/study', { date, subject: 'Arabic', startTime: '09:00', endTime: '09:40', durationMinutes: 40 });
    const same = await a('POST', '/time-tracker', { date, category: 'Study', title: 'Arabic', startTime: '09:00', endTime: '09:40' });
    assert.equal(await done(id), false);
    await a('PUT', `/time-tracker/${same._id}`, { startTime: '09:20', endTime: '10:00' });
    assert.equal(await done(id), true);
    await a('DELETE', `/time-tracker/${same._id}`);
    assert.equal(await done(id), false);
  });

  await check('sleep and workouts', async () => {
    const sleep = await habit('Sleep', 'sleep', { autoMinutes: 420 });
    const gym = await habit('Gym', 'workout');
    await a('POST', '/time-tracker', { date, category: 'Sleep', title: 'Nap', durationMinutes: 60 });
    assert.equal(await done(sleep), false);
    await a('POST', '/time-tracker', { date, category: 'Sleep', title: 'Sleep', startTime: '23:00', endTime: '05:30' });
    assert.equal(await done(sleep), true);
    const w = await a('POST', '/workouts', { date, name: 'Running', trackingType: 'duration', durationMinutes: 20 });
    assert.equal(await done(gym), true);
    await a('DELETE', `/workouts/${w._id}`);
    assert.equal(await done(gym), false);
  });

  await check('a finished fast, and its correction', async () => {
    const id = await habit('IF', 'fasting');
    const { entry } = await a('POST', '/fasting/record', { targetHours: 12, startTime: '2026-12-10T14:00:00Z', endTime: '2026-12-20T14:00:00Z', date });
    assert.equal(await done(id), true);
    await a('PUT', `/fasting/history/${entry.id}`, { endTime: '2026-12-11T02:00:00Z', date: '2026-12-11' });
    assert.deepEqual([await done(id), await done(id, '2026-12-11')], [false, true]);
  });

  await check('a tick made by hand stays', async () => {
    const id = await habit('Quran by hand', 'quran');
    await toggle(id);
    const entry = await a('POST', '/islamic/quran', { date, surah: 'Yasin' });
    await a('DELETE', `/islamic/quran/${entry._id}`);
    assert.equal(await done(id), true);
    await toggle(id);
    assert.equal(await done(id), false);
  });

  await check('setting it later ticks the last week; turning it off keeps the ticks', async () => {
    const today = new Date().toISOString().split('T')[0];
    await a('POST', '/islamic/quran', { date: today, surah: 'Al-Kahf' });
    const id = await habit('Later', '');
    assert.equal(await done(id, today), false);
    await a('PUT', `/habits/${id}`, { autoFrom: 'quran' });
    assert.equal(await done(id, today), true);
    await a('PUT', `/habits/${id}`, { name: 'Renamed by an older app' });
    assert.equal((await a('GET', '/habits')).find((h) => h._id === id).autoFrom, 'quran');
    await a('PUT', `/habits/${id}`, { autoFrom: '' });
    assert.equal(await done(id, today), true);
  });

  await check('unknown trackers are refused, minutes only where they count', async () => {
    const saved = await a('POST', '/habits', { name: 'Odd', autoFrom: 'constructor', autoMinutes: 30 });
    assert.deepEqual([saved.autoFrom, saved.autoMinutes], ['', 0]);
    const quran = await a('POST', '/habits', { name: 'Q', autoFrom: 'quran', autoMinutes: 30 });
    assert.deepEqual([quran.autoFrom, quran.autoMinutes], ['quran', 0]);
  });

  await check('goals move with it, and accounts stay apart', async () => {
    const id = await habit('Goal habit', 'salah:Asr');
    const goal = await a('POST', '/goals', { title: 'Deen', linkedHabits: [id], targetDate: '2027-06-30' });
    const before = await HabitLog.countDocuments({ habitId: id });
    await a('POST', '/islamic/salah', { date: '2026-12-21', salah: 'Asr', status: 'onTime' });
    assert.equal(await HabitLog.countDocuments({ habitId: id }), before + 1);
    assert.ok((await a('GET', '/goals')).some((g) => g._id === goal._id));
    await b('POST', '/islamic/salah', { date: '2026-12-22', salah: 'Asr', status: 'onTime' });
    assert.equal(await HabitLog.countDocuments({ habitId: id, date: '2026-12-22' }), 0);
  });

  assert.equal(failures.length, 0);
  console.log('\nAll auto-habit checks passed');
} finally {
  server.close();
  await mongoose.disconnect();
  await mongod.stop();
}
