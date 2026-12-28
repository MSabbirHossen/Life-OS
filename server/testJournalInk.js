// Verifies that handwriting is saved with a journal entry and stays out of lists.
// Standalone script, in-memory database: node server/testJournalInk.js
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

process.env.VERCEL = '1'; // server.js must not start its own listener
process.env.JWT_SECRET = 'ink-test';

const mongod = await MongoMemoryServer.create();
await mongoose.connect(mongod.getUri());
const { default: app } = await import('./server.js');
const { User } = await import('./models/User.js');
const server = app.listen(0, '127.0.0.1');
await new Promise((r) => server.once('listening', r));

const accountFor = async (email) => {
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
const a = await accountFor('a@example.com');
const b = await accountFor('b@example.com');
const date = '2026-12-28';
const ink = '{"v":1,"s":[["black",4,[40,80,50]]]}';
const inkOf = async (id, account = a) => (await account('GET', `/journal/${id}/ink`)).data.ink;
const check = async (name, fn) => {
  await fn();
  console.log(`✓ ${name}`);
};

try {
  let id;
  await check('an entry can be handwriting only', async () => {
    const { status, data } = await a('POST', '/journal', { date, ink });
    assert.equal(status, 201);
    assert.equal(data.hasInk, true);
    assert.equal('ink' in data, false);
    id = data._id;
    assert.equal(await inkOf(id), ink);
  });
  await check('lists and the dashboard say it is there without sending it', async () => {
    const [entry] = (await a('GET', '/journal')).data;
    assert.equal(entry.hasInk, true);
    assert.equal('ink' in entry, false);
    const dashboard = JSON.stringify((await a('GET', `/dashboard/summary?date=${date}`)).data);
    assert.ok(dashboard.includes('"hasInk":true'));
    assert.equal(dashboard.includes('"ink"'), false);
  });
  await check('the download of all data has it', async () => {
    assert.equal(JSON.stringify((await a('GET', '/backup/export')).data).includes(JSON.stringify(ink)), true);
  });
  await check('nobody else can read it', async () => {
    assert.equal((await b('GET', `/journal/${id}/ink`)).status, 404);
  });
  await check('changing the text keeps it', async () => {
    const { data } = await a('PUT', `/journal/${id}`, { summary: 'Text' });
    assert.equal(data.hasInk, true);
    await a('POST', '/journal', { date, summary: 'Other text' });
    assert.equal(await inkOf(id), ink);
  });
  await check('a second page for the same day does not replace it', async () => {
    assert.equal((await a('POST', '/journal', { date, ink: '{"v":1,"s":[]}' })).status, 409);
    assert.equal(await inkOf(id), ink);
  });
  await check('nonsense and too much are refused', async () => {
    for (const bad of ['x', '{}', 5, { $gt: '' }, null, `{"v":1,"s":["${'x'.repeat(900_000)}"]}`]) {
      assert.equal((await a('PUT', `/journal/${id}`, { ink: bad })).status, 400);
    }
    assert.equal(await inkOf(id), ink);
  });
  await check('it can be removed', async () => {
    assert.equal((await a('PUT', `/journal/${id}`, { ink: '' })).data.hasInk, false);
    assert.equal(await inkOf(id), '');
  });
  console.log('All handwriting checks passed');
} catch (err) {
  console.error('✗', err);
  process.exitCode = 1;
} finally {
  server.close();
  await mongoose.disconnect();
  await mongod.stop();
}
