// Verifies the daily dhikr log. Standalone script: node server/testDhikrHistory.js
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

process.env.VERCEL = '1'; // server.js must not start its own listener
process.env.JWT_SECRET = 'dhikr-test';
const { default: app } = await import('./server.js');
const { User } = await import('./models/User.js');
const { DhikrCount } = await import('./models/DhikrCount.js');

const mongod = await MongoMemoryServer.create();
await mongoose.connect(mongod.getUri());
await DhikrCount.init();
const server = app.listen(0, '127.0.0.1');
await new Promise((r) => server.once('listening', r));

const signIn = async (name) => {
  const user = await User.create({ name, email: `${name}@example.com` });
  const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${jwt.sign({ id: user._id }, process.env.JWT_SECRET)}` };
  return async (method, path, body) => {
    const res = await fetch(`http://127.0.0.1:${server.address().port}/api/islamic/adhkar${path}`, { method, headers, body: body && JSON.stringify(body) });
    return { status: res.status, body: await res.json() };
  };
};
const [me, other] = [await signIn('one'), await signIn('two')];
const december = '/history?from=2026-12-01&to=2026-12-31';
const count = (said, device = 'phone123', date = '2026-12-28') => me('POST', '/counts', { date, device, said });

const checks = {
  'sending the same total again does not count twice, and devices add up': async () => {
    await count({ prayer: { subhan: 33 } });
    await count({ prayer: { subhan: 66, hamd: 0 } });
    await count({ prayer: { subhan: 66, hamd: 0 } });
    await count({ prayer: { subhan: 4 }, any: { hawl: 7 } }, 'laptop12');
    const { body } = await me('GET', december);
    assert.deepEqual(body, [{ date: '2026-12-28', morning: false, evening: false, said: { prayer: { subhan: 70 }, any: { hawl: 7 } } }]);
  },
  'ticked days are in the list, newest first, and other months are not': async () => {
    await me('POST', '', { date: '2026-12-29', morningCompleted: true });
    await me('POST', '', { date: '2026-12-27', morningCompleted: false });
    await count({ any: { hawl: 1 } }, 'phone123', '2026-11-30');
    const { body } = await me('GET', december);
    assert.deepEqual(body.map((d) => [d.date, d.morning]), [['2026-12-29', true], ['2026-12-28', false]]);
  },
  'first sends at the same moment make one entry': async () => {
    await Promise.all(Array.from({ length: 8 }, () => count({ any: { hawl: 3 } }, 'tablet12', '2026-10-01')));
    assert.equal(await DhikrCount.countDocuments({ date: '2026-10-01' }), 1);
  },
  'nobody sees or changes the log of someone else': async () => {
    await other('POST', '/counts', { date: '2026-12-28', device: 'phone123', said: { any: { hawl: 999 } } });
    assert.equal((await me('GET', december)).body[1].said.any.hawl, 7);
    assert.equal((await other('GET', december)).body.length, 1);
  },
  'wrong data is refused': async () => {
    for (const said of [null, [], { x: { a: 1 } }, { any: { 'a.b': 1 } }, { any: { $inc: 1 } }, { any: { hawl: -1 } }, { any: { hawl: '5' } }, { any: 5 }]) {
      assert.equal((await count(said)).status, 400, JSON.stringify(said));
    }
    assert.equal((await count({}, { $ne: '' })).status, 400);
    assert.equal((await count({}, 'phone123', { $gt: '' })).status, 400);
    assert.equal((await me('GET', '/history?from[$gt]=&to=2026-12-31')).status, 400);
  },
};

let failures = 0;
for (const [name, check] of Object.entries(checks)) {
  try {
    await check();
    console.log(`✓ ${name}`);
  } catch (error) {
    failures += 1;
    console.log(`✗ ${name}\n${error.message}`);
  }
}
server.close();
await mongoose.disconnect();
await mongod.stop();
console.log(failures ? `\n${failures} dhikr checks failed` : '\nALL DHIKR CHECKS PASSED');
process.exit(failures ? 1 : 0);
