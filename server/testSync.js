// Verifies that a change on one device is seen by the account's other devices.
// Standalone script, in-memory database: node server/testSync.js
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

process.env.VERCEL = '1'; // server.js must not start its own listener
process.env.JWT_SECRET = 'sync-test';

const mongod = await MongoMemoryServer.create();
await mongoose.connect(mongod.getUri());
const { default: app } = await import('./server.js');
const { User } = await import('./models/User.js');
const server = app.listen(0, '127.0.0.1');
await new Promise((r) => server.once('listening', r));

const accountFor = async (email) => {
  const user = await User.create({ name: 'Tester', email });
  const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET);
  // Every device of the account signs in with a token of its own; here one will do.
  return async (method, path, body) => {
    const res = await fetch(`http://127.0.0.1:${server.address().port}/api${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, Origin: 'https://localhost' },
      body: body && JSON.stringify(body),
    });
    return { status: res.status, data: await res.json(), headers: res.headers, revision: Number(res.headers.get('x-sync-revision')) };
  };
};
const a = await accountFor('a@example.com');
const b = await accountFor('b@example.com');
const revisionOf = async (account) => (await account('GET', '/sync')).data.revision;
const date = '2026-12-27';
const check = async (name, fn) => {
  await fn();
  console.log(`✓ ${name}`);
};

try {
  await check('needs an account', async () => {
    const url = `http://127.0.0.1:${server.address().port}/api/sync`;
    assert.equal((await fetch(url)).status, 401);
    assert.equal((await fetch(`${url}/preferences`)).status, 401);
  });
  await check('every kind of entry raises the revision, once, and tells the device that made it', async () => {
    assert.equal(await revisionOf(a), 0);
    const changes = [
      ['POST', '/journal', { date, summary: 'x' }],
      ['POST', '/time-tracker/logs', { date, activityName: 'Read', activity: 'Read', category: 'Study', startTime: '09:00', endTime: '10:00' }],
      ['POST', '/finance/transactions', { date, type: 'expense', amount: 5, category: 'Food' }],
      ['POST', '/habits', { name: 'Walk', title: 'Walk' }],
      ['POST', '/water', { date, glasses: 1 }],
      ['POST', '/body-metrics', { date, weightKg: 70 }],
      ['POST', '/islamic/salah', { date, salah: 'Fajr', prayerName: 'Fajr', status: 'jamaah' }],
      ['POST', '/islamic/quran', { date, surahName: 'Al-Baqarah', pagesRead: 2 }],
      ['POST', '/goals', { title: 'Goal', type: 'short_term' }],
      ['PUT', '/fasting/state', { isActive: true, startTime: new Date().toISOString() }],
      ['PUT', '/auth/profile', { name: 'New name', dailyStudyMinutesGoal: 90 }],
    ];
    for (const [i, change] of changes.entries()) {
      const res = await a(...change);
      assert.ok(res.status < 300, `${change[1]}: ${res.status} ${JSON.stringify(res.data)}`);
      assert.equal(res.revision, i + 1, change[1]);
      assert.equal(await revisionOf(a), i + 1, change[1]);
    }
    assert.equal((await a('GET', '/auth/profile')).data.dailyStudyMinutesGoal, 90);
  });
  await check('the phone apps, on another origin, may read the revision', async () => {
    const { headers } = await a('POST', '/water', { date, glasses: 2 });
    assert.match(headers.get('access-control-expose-headers'), /x-sync-revision/i);
  });
  await check('reading and refused requests do not raise it, and accounts stay apart', async () => {
    const before = await revisionOf(a);
    await a('GET', `/dashboard/summary?date=${date}`);
    assert.equal((await a('POST', '/islamic/quran', {})).status, 400);
    assert.equal((await a('DELETE', `/journal/${new mongoose.Types.ObjectId()}`)).status, 404);
    assert.equal(await revisionOf(a), before);
    assert.equal(await revisionOf(b), 0);
  });
  await check('changes made at the same moment are all counted', async () => {
    const before = await revisionOf(a);
    const seen = await Promise.all(Array.from({ length: 10 }, () => a('POST', '/finance/transactions', { date, type: 'expense', amount: 1, category: 'Food' })));
    assert.equal(new Set(seen.map((r) => r.revision)).size, 10);
    assert.equal(await revisionOf(a), before + 10);
  });
  await check('settings follow the account, one by one, and nonsense is left out', async () => {
    await a('PATCH', '/sync/preferences', { theme: 'dark', prayer: { city: 'dhaka', method: '', asr: '', notify: true } });
    await a('PATCH', '/sync/preferences', { language: 'bn', theme: 'pink', other: 1 });
    assert.deepEqual((await a('GET', '/sync/preferences')).data, { theme: 'dark', prayer: { city: 'dhaka', method: '', asr: '' }, language: 'bn' });
    assert.equal((await a('PATCH', '/sync/preferences', { theme: { $gt: '' } })).status, 400);
    assert.deepEqual((await b('GET', '/sync/preferences')).data, {});
  });
  await check('a verse marked on two devices the same day is one entry, seen by both', async () => {
    const verse = { date, surahName: 'Al-Baqarah 2:255', pagesRead: 0, ayatsRead: 1, verseItem: 'quran-261', readAt: 1000 };
    const first = await a('POST', '/islamic/quran', verse);
    const second = await a('POST', '/islamic/quran', { ...verse, readAt: 2000 });
    assert.equal(first.data._id, second.data._id);
    await a('POST', '/islamic/hadith', { date, text: 'Text', verseItem: 'muslim-0', readAt: 3000 });
    const { data } = await a('GET', '/islamic/reads');
    assert.deepEqual(data.map((e) => [e.item, e.at]), [['quran-261', 1000], ['muslim-0', 3000]]);
    assert.deepEqual((await b('GET', '/islamic/reads')).data, []);
  });
  await check('an entry from an older app version can be told which verse it is', async () => {
    const old = (await a('POST', '/islamic/quran', { date, surahName: 'Al-Fatihah 1:1', pagesRead: 0, ayatsRead: 1 })).data;
    await a('PUT', `/islamic/quran/${old._id}`, { verseItem: 'quran-0', readAt: 4000 });
    const found = (await a('GET', '/islamic/reads')).data.find((e) => e.id === old._id);
    assert.deepEqual([found.item, found.at], ['quran-0', 4000]);
  });
  console.log('All sync checks passed');
} catch (err) {
  console.error('✗', err);
  process.exitCode = 1;
} finally {
  server.close();
  await mongoose.disconnect();
  await mongod.stop();
}
