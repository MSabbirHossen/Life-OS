// Age, height, weight and target weight are given once and used everywhere.
import assert from 'node:assert/strict';
import { MongoMemoryServer } from 'mongodb-memory-server';

const mongod = await MongoMemoryServer.create();
Object.assign(process.env, { MONGODB_URI: mongod.getUri('body'), JWT_SECRET: 'body-test-only', VERCEL: '1', NODE_ENV: 'test' });
const { default: mongoose } = await import('mongoose');
await mongoose.connect(process.env.MONGODB_URI);
const { default: app } = await import('./server.js');
const { User } = await import('./models/User.js');
const { BodyMetric } = await import('./models/BodyMetric.js');
const { default: jwt } = await import('jsonwebtoken');

const server = app.listen(0);
const today = new Date().toISOString().slice(0, 10);
const person = async (email, more = {}) => {
  const user = await User.create({ name: 'Body', email, passwordHash: 'body-test-only', ...more });
  const token = jwt.sign({ id: user._id, v: user.sessionVersion }, process.env.JWT_SECRET);
  const call = async (method, path, body) => {
    const res = await fetch(`http://localhost:${server.address().port}/api${path}`, {
      method, headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: body && JSON.stringify(body),
    });
    return { status: res.status, data: await res.json() };
  };
  return { user, call };
};
const plan = {
  goal: 'lose_fat', experience: 'some', sex: 'female', age: 30, weightKg: 80, heightCm: 170, targetWeightKg: 70.5,
  days: [1, 3, 5], minutes: 45, place: 'gym', extras: [], focus: [], avoid: [], cardio: 'walking', healthCondition: false,
};

const checks = {
  'a new account has nothing filled in, and the old default is no target': async () => {
    const { call } = await person('new@example.com');
    assert.deepEqual((await call('GET', '/body')).data, { sex: null, age: null, heightCm: null, weightKg: null, targetWeightKg: null });
  },
  'what an account had before is still known': async () => {
    const { call } = await person('old@example.com', {
      weightGoal: 64, preferences: { macros: { bodyProfile: { gender: 'female', age: 41, heightCm: 160, weightKg: 71 } } },
    });
    assert.deepEqual((await call('GET', '/body')).data, { sex: 'female', age: 41, heightCm: 160, weightKg: 71, targetWeightKg: 64 });
  },
  'the calculator and the planner fill in each other': async () => {
    const { user, call } = await person('both@example.com');
    assert.equal((await call('POST', '/workout-plan', { profile: plan, today })).status, 201);
    assert.deepEqual((await call('GET', '/body')).data, { sex: 'female', age: 30, heightCm: 170, weightKg: 80, targetWeightKg: 70.5 });

    await call('PUT', '/body', { age: 31, heightCm: 171, weightKg: 78, targetWeightKg: 69, date: today });
    const { profile } = (await call('GET', '/workout-plan')).data.plan;
    assert.deepEqual([profile.age, profile.heightCm, profile.weightKg, profile.targetWeightKg], [31, 171, 78, 69]);
    assert.equal(await BodyMetric.countDocuments({ userId: user._id }), 1);

    // A measurement on the Workouts page counts too.
    await call('POST', '/body-metrics', { date: today, weightKg: 77 });
    assert.equal((await call('GET', '/workout-plan')).data.plan.profile.weightKg, 77);

    // Emptying the target empties it everywhere.
    await call('PUT', '/body', { targetWeightKg: null });
    assert.equal((await call('GET', '/body')).data.targetWeightKg, null);
    assert.equal((await call('GET', '/workout-plan')).data.plan.profile.targetWeightKg, null);

    // And from the planner's own form.
    await call('PUT', '/workout-plan/settings', { profile: { ...plan, weightKg: 77, targetWeightKg: 68 }, today });
    assert.equal((await call('GET', '/body')).data.targetWeightKg, 68);
  },
  'a target that points the other way does not change the plan': async () => {
    const { call } = await person('other@example.com');
    await call('POST', '/workout-plan', { profile: plan, today });
    await call('PUT', '/body', { targetWeightKg: 90 });
    assert.equal((await call('GET', '/workout-plan')).data.plan.profile.targetWeightKg, 70.5);
  },
  'saving the same again adds no measurement': async () => {
    const { user, call } = await person('same@example.com');
    await BodyMetric.create({ userId: user._id, date: '2026-01-01', weightKg: 60, heightCm: 165 });
    await call('PUT', '/body', { weightKg: 60, heightCm: 165, age: 25 });
    assert.equal(await BodyMetric.countDocuments({ userId: user._id }), 1);
  },
  'an older app can still save the target, without wiping a newer one': async () => {
    const { call } = await person('phone@example.com');
    await call('PUT', '/auth/profile', { name: 'Body', weightGoal: 70 });
    assert.equal((await call('GET', '/body')).data.targetWeightKg, null);
    await call('PUT', '/auth/profile', { weightGoal: 66 });
    assert.equal((await call('GET', '/body')).data.targetWeightKg, 66);
  },
  'nonsense is refused, and others stay out': async () => {
    const { call } = await person('bad@example.com');
    for (const bad of [{ age: 0 }, { weightKg: 'x' }, { heightCm: null }, { sex: 'x' }, { targetWeightKg: 5 }]) {
      assert.equal((await call('PUT', '/body', bad)).status, 400, JSON.stringify(bad));
    }
    assert.equal((await fetch(`http://localhost:${server.address().port}/api/body`)).status, 401);
    assert.equal((await call('GET', '/body')).data.weightKg, null);
  },
};

let failures = 0;
for (const [name, check] of Object.entries(checks)) {
  try {
    await check();
    console.log(`✓ ${name}`);
  } catch (error) {
    failures += 1;
    console.log(`✗ ${name}\n${error.stack.split('\n').slice(0, 12).join('\n')}`);
  }
}
server.close();
await mongoose.disconnect();
await mongod.stop();
console.log(failures ? `\n${failures} body checks failed` : '\nALL BODY CHECKS PASSED');
process.exit(failures ? 1 : 0);
