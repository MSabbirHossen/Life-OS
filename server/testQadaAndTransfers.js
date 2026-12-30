// What is owed in qada, edited transfers and goals finished by hand.
// Standalone script: node server/testQadaAndTransfers.js
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

process.env.VERCEL = '1'; // server.js must not start its own listener
process.env.JWT_SECRET = 'qada-and-transfers-test';

const mongod = await MongoMemoryServer.create();
await mongoose.connect(mongod.getUri());
const { default: app } = await import('./server.js');
const { User } = await import('./models/User.js');
const { SalahLog } = await import('./models/SalahLog.js');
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
const owed = async (prayer, as = a) => (await as('GET', '/islamic/qada')).data.find((q) => q.prayerName === prayer).totalOwed;
const mark = (salah, status, on = date) => a('POST', '/islamic/salah', { date: on, salah, status });
const accounts = async () => (await a('GET', '/finance/summary?currency=USD')).data;

try {
  await check('the calculator adds to what is owed', async () => {
    await a('POST', '/islamic/qada', { prayers: ['Fajr', 'Dhuhr'], addOwed: 365 });
    await a('POST', '/islamic/qada', { prayers: ['Fajr'], addOwed: 92 });
    assert.equal(await owed('Fajr'), 457);
    assert.equal(await owed('Dhuhr'), 365);
    assert.equal(await owed('Asr'), 0);
  });

  await check('a missed prayer is owed only while it stays missed', async () => {
    await mark('Asr', 'missed');
    await mark('Asr', 'missed');
    assert.equal(await owed('Asr'), 1);
    assert.equal(await owed('Asr', b), 0);
    for (const status of ['onTime', 'qada', 'pending']) {
      await mark('Asr', status);
      assert.equal(await owed('Asr'), 0, status);
      await mark('Asr', 'missed');
      assert.equal(await owed('Asr'), 1);
    }
  });

  await check('quick taps past "missed" leave nothing behind', async () => {
    await Promise.all(['late', 'missed', 'qada'].map((s) => mark('Isha', s)));
    await mark('Isha', 'qada');
    assert.equal(await owed('Isha'), 0);
  });

  await check('a prayer marked missed before this existed is not counted', async () => {
    const { userId } = await SalahLog.findOne({ salah: 'Asr', date });
    await SalahLog.collection.insertOne({ userId, date: '2026-01-01', salah: 'Maghrib', status: 'missed' });
    await mark('Maghrib', 'missed', '2026-01-01');
    assert.equal(await owed('Maghrib'), 0);
    await mark('Maghrib', 'onTime', '2026-01-01');
    assert.equal(await owed('Maghrib'), 0);
  });

  await check('a total set by hand is the whole total', async () => {
    const same = await a('POST', '/islamic/qada', { prayerName: 'Asr', totalOwed: 1, setCompleted: 0 });
    assert.equal(same.data.totalOwed, 1);
    await mark('Asr', 'onTime');
    assert.equal(await owed('Asr'), 0);
    await mark('Asr', 'missed');
    const set = await a('POST', '/islamic/qada', { prayerName: 'Asr', totalOwed: 10 });
    assert.equal(set.data.totalOwed, 10);
    assert.equal(await owed('Asr'), 10);
    await mark('Asr', 'onTime');
    assert.equal(await owed('Asr'), 10);
    const all = await a('POST', '/islamic/qada', { prayerName: 'All', totalOwed: 5 });
    assert.deepEqual(all.data.map((q) => q.totalOwed), [5, 5, 5, 5, 5, 5]);
    assert.equal((await a('POST', '/islamic/qada', { prayerName: 'Asr', addOwed: 'x' })).status, 400);
  });

  await check('editing a transfer never loses money', async () => {
    await a('POST', '/finance/transactions', { date, type: 'income', amount: 3000, currency: 'USD', category: 'Salary & Wages', paymentMethod: 'Bank Transfer' });
    const { data: tx } = await a('POST', '/finance/transfer', { date, fromPaymentMethod: 'Bank Transfer', toPaymentMethod: 'Cash', fromCurrency: 'USD', toCurrency: 'USD', fromAmount: 100, toAmount: 100 });
    const holds = async (bank, cash) => {
      const s = await accounts();
      assert.deepEqual([s.netSavings, s.methodBalances['Bank Transfer'], s.methodBalances.Cash], [3000, bank, cash]);
    };
    await a('PUT', `/finance/transactions/${tx._id}`, { amount: 200, toAmount: 200 });
    await holds(2800, 200);
    await a('PUT', `/finance/transactions/${tx._id}`, { type: 'transfer', amount: 50, currency: 'USD', category: 'Transfer', paymentMethod: 'Bank Transfer' }); // an older app
    await holds(2950, 50);
    await a('PUT', `/finance/transactions/${tx._id}`, { title: 'Savings' });
    await holds(2950, 50);
  });

  await check('a goal without habits can be finished and reopened', async () => {
    const { data: goal } = await a('POST', '/goals', { title: 'Renew passport' });
    const progress = async () => (await a('GET', '/goals')).data[0].progressPercent;
    await a('PUT', `/goals/${goal._id}`, { manualProgressPercent: 100, status: 'completed' });
    assert.equal(await progress(), 100);
    await a('PUT', `/goals/${goal._id}`, { manualProgressPercent: null, status: 'active' });
    assert.equal(await progress(), 0);
  });
} finally {
  server.close();
  await mongoose.disconnect();
  await mongod.stop();
}
