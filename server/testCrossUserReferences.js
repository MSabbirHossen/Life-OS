// Regression tests for F2: cross-user document references (study topics, goals, habits).
// Standalone script (like the other server/test*.js files): node server/testCrossUserReferences.js
// Uses a throwaway in-memory MongoDB and calls the controllers directly.
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { User } from './models/User.js';
import { StudySession } from './models/StudySession.js';
import { StudyTopic } from './models/StudyTopic.js';
import { Goal } from './models/Goal.js';
import * as study from './controllers/studyController.js';
import * as goals from './controllers/goalsController.js';
import * as habits from './controllers/habitsController.js';

const SECRET_TOPIC = 'ALICE PRIVATE TOPIC TITLE';
const SECRET_SUBJECT = 'Alice private subject';
const SECRET_HABIT = 'ALICE PRIVATE HABIT';
const SECRET_HABIT_NOTE = 'alice private habit description';
const SECRET_GOAL = 'ALICE PRIVATE GOAL';

const mockRes = () => {
  const res = { statusCode: 200 };
  res.status = (code) => {
    res.statusCode = code;
    return res;
  };
  res.json = (data) => {
    res.body = data;
    return res;
  };
  return res;
};

const call = async (handler, user, { body = {}, params = {}, query = {} } = {}) => {
  const res = mockRes();
  await handler({ user: { _id: user._id }, body, params, query }, res);
  // Round-trip like Express would, so populated documents are serialised.
  res.json_ = JSON.parse(JSON.stringify(res.body ?? null));
  return res;
};

let passed = 0;
const failures = [];
const check = async (name, fn) => {
  try {
    await fn();
    passed += 1;
    console.log(`✓ ${name}`);
  } catch (err) {
    failures.push(name);
    console.log(`✗ ${name}\n    ${err.message}`);
  }
};
const expect = (condition, message) => {
  if (!condition) throw new Error(message);
};
const expectStatus = (res, status) =>
  expect(res.statusCode === status, `expected ${status}, got ${res.statusCode}: ${JSON.stringify(res.body)}`);

let alice;
const leakMarkers = () => [SECRET_TOPIC, SECRET_SUBJECT, SECRET_HABIT, SECRET_HABIT_NOTE, SECRET_GOAL, String(alice._id)];
const expectNoLeak = (res, label) => {
  const text = JSON.stringify(res.json_);
  const found = leakMarkers().filter((m) => text.includes(m));
  expect(found.length === 0, `${label} response contains another user's data: ${found.join(', ')}`);
};

async function run() {
  console.log('--- CROSS-USER REFERENCE REGRESSION SUITE (F2) ---');
  const mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());

  alice = await User.create({ name: 'Alice', email: 'alice@example.com', passwordHash: 'alice-pass-123' });
  const bob = await User.create({ name: 'Bob', email: 'bob@example.com', passwordHash: 'bob-pass-123' });

  // Alice's private documents
  const aTopic = await call(study.createStudyTopic, alice, { body: { subject: SECRET_SUBJECT, title: SECRET_TOPIC } });
  const aHabit = await call(habits.createHabit, alice, { body: { name: SECRET_HABIT, description: SECRET_HABIT_NOTE } });
  const aGoal = await call(goals.createGoal, alice, { body: { title: SECRET_GOAL } });
  const aliceTopicId = aTopic.json_._id;
  const aliceHabitId = aHabit.json_._id;
  const aliceGoalId = aGoal.json_._id;
  expect(aliceTopicId && aliceHabitId && aliceGoalId, 'fixture setup failed');

  // Bob's own documents
  const bTopic = await call(study.createStudyTopic, bob, { body: { subject: 'Physics', title: 'Bob Optics' } });
  const bHabit = await call(habits.createHabit, bob, { body: { name: 'Bob Run' } });
  const bGoal = await call(goals.createGoal, bob, { body: { title: 'Bob Goal' } });
  const bobTopicId = bTopic.json_._id;
  const bobHabitId = bHabit.json_._id;
  const bobGoalId = bGoal.json_._id;
  const bSession = await call(study.createStudySession, bob, {
    body: { date: '2026-12-15', subject: 'Physics', durationMinutes: 30 },
  });
  const bobSessionId = bSession.json_._id;
  const missingId = new mongoose.Types.ObjectId().toString();

  // 1
  await check('1. a user can reference their own topic in a study session', async () => {
    const res = await call(study.createStudySession, alice, {
      body: { date: '2026-12-15', durationMinutes: 25, topicId: aliceTopicId },
    });
    expectStatus(res, 201);
    expect(res.json_.topicId?.title === SECRET_TOPIC, 'own topic was not populated');
    expect(res.json_.subject === SECRET_SUBJECT, 'subject was not taken from own topic');
    const topic = await StudyTopic.findById(aliceTopicId);
    expect(topic.status === 'in_progress', 'own topic status did not advance from backlog');
  });

  // 2
  await check("2. a user cannot reach another user's topic through a study session", async () => {
    const before = await StudySession.countDocuments({ userId: bob._id });
    const created = await call(study.createStudySession, bob, {
      body: { date: '2026-12-15', subject: 'x', durationMinutes: 10, topicId: aliceTopicId },
    });
    expectStatus(created, 404);
    expectNoLeak(created, 'create');
    expect((await StudySession.countDocuments({ userId: bob._id })) === before, 'session was saved anyway');

    const updated = await call(study.updateStudySession, bob, {
      params: { id: bobSessionId },
      body: { topicId: aliceTopicId },
    });
    expectStatus(updated, 404);
    expectNoLeak(updated, 'update');
    const stored = await StudySession.findById(bobSessionId);
    expect(!stored.topicId, 'foreign topicId was stored on update');

    const topic = await StudyTopic.findById(aliceTopicId);
    expect(topic.userId.toString() === alice._id.toString(), "alice's topic changed owner");
    const list = await call(study.getStudySessions, bob);
    expectNoLeak(list, 'list');
  });

  await check('2b. a foreign topic reference already stored is never populated', async () => {
    await StudySession.create({
      userId: bob._id,
      date: '2026-12-14',
      subject: 'legacy',
      durationMinutes: 5,
      topicId: aliceTopicId,
    });
    const list = await call(study.getStudySessions, bob);
    expectStatus(list, 200);
    expectNoLeak(list, 'list');
  });

  // 3
  await check('3. a user can link their own habits to a goal', async () => {
    const created = await call(goals.createGoal, bob, { body: { title: 'Bob habit goal', linkedHabitIds: [bobHabitId] } });
    expectStatus(created, 201);
    const list = await call(goals.getGoals, bob);
    const goal = list.json_.find((g) => g.title === 'Bob habit goal');
    expect(goal?.linkedHabitIds?.[0]?.name === 'Bob Run', 'own habit was not populated');
  });

  // 4
  await check("4. a user cannot reach another user's habit through a goal", async () => {
    const before = await Goal.countDocuments({ userId: bob._id });
    const created = await call(goals.createGoal, bob, { body: { title: 'probe', linkedHabitIds: [aliceHabitId] } });
    expectStatus(created, 404);
    expectNoLeak(created, 'create');
    expect((await Goal.countDocuments({ userId: bob._id })) === before, 'goal was saved anyway');

    const viaLegacyField = await call(goals.createGoal, bob, { body: { title: 'probe2', linkedHabits: [aliceHabitId] } });
    expectStatus(viaLegacyField, 404);

    const updated = await call(goals.updateGoal, bob, { params: { id: bobGoalId }, body: { linkedHabitIds: [aliceHabitId] } });
    expectStatus(updated, 404);
    expectNoLeak(updated, 'update');
    const stored = await Goal.findById(bobGoalId);
    expect(stored.linkedHabitIds.length === 0, 'foreign habit was stored on update');

    const list = await call(goals.getGoals, bob);
    expectNoLeak(list, 'list');
  });

  // 5
  await check('5. a mixed list of own and foreign habits is rejected as a whole', async () => {
    const created = await call(goals.createGoal, bob, {
      body: { title: 'mixed', linkedHabitIds: [bobHabitId, aliceHabitId] },
    });
    expectStatus(created, 404);
    expectNoLeak(created, 'create');
    expect(!(await Goal.findOne({ userId: bob._id, title: 'mixed' })), 'mixed goal was saved');
  });

  await check('5b. foreign habits already stored on a goal are never populated', async () => {
    await Goal.create({ userId: bob._id, title: 'legacy mixed', linkedHabitIds: [bobHabitId, aliceHabitId] });
    const list = await call(goals.getGoals, bob);
    expectStatus(list, 200);
    expectNoLeak(list, 'list');
    const goal = list.json_.find((g) => g.title === 'legacy mixed');
    expect(goal?.linkedHabitIds?.some((h) => h?.name === 'Bob Run'), 'own habit was dropped');
  });

  // 6
  await check('6. missing references are handled safely', async () => {
    const res1 = await call(study.createStudySession, bob, {
      body: { date: '2026-12-15', subject: 'x', durationMinutes: 10, topicId: missingId },
    });
    expectStatus(res1, 404);
    const res2 = await call(goals.createGoal, bob, { body: { title: 'missing', linkedHabitIds: [missingId] } });
    expectStatus(res2, 404);
    // Foreign and missing references must be indistinguishable to the caller.
    const foreign = await call(study.createStudySession, bob, {
      body: { date: '2026-12-15', subject: 'x', durationMinutes: 10, topicId: aliceTopicId },
    });
    expect(
      foreign.statusCode === res1.statusCode && foreign.json_.message === res1.json_.message,
      'foreign and missing topics produce different responses'
    );
    // Empty values still mean "no reference".
    const empty = await call(study.createStudySession, bob, {
      body: { date: '2026-12-15', subject: 'x', durationMinutes: 10, topicId: '', goalId: null },
    });
    expectStatus(empty, 201);
    const noHabits = await call(goals.createGoal, bob, { body: { title: 'no habits', linkedHabitIds: [] } });
    expectStatus(noHabits, 201);
  });

  // 7
  await check('7. invalid IDs are rejected without a server error', async () => {
    const bad = ['not-an-id', '0123456789ab', { $ne: null }, 12345];
    for (const value of bad) {
      const s = await call(study.createStudySession, bob, {
        body: { date: '2026-12-15', subject: 'x', durationMinutes: 10, topicId: value },
      });
      expectStatus(s, 400);
      const g = await call(goals.createGoal, bob, { body: { title: 'bad', linkedHabitIds: [value] } });
      expectStatus(g, 400);
    }
    const notArray = await call(goals.createGoal, bob, { body: { title: 'bad', linkedHabitIds: 'abc' } });
    expectStatus(notArray, 400);
  });

  await check("7b. session goal/habit and topic goal links never store another user's documents", async () => {
    // These links are not populated; foreign or missing ids are dropped rather than stored.
    const s1 = await call(study.createStudySession, bob, {
      body: { date: '2026-12-15', subject: 'x', durationMinutes: 10, goalId: aliceGoalId, habitId: aliceHabitId },
    });
    expectStatus(s1, 201);
    expect(!s1.json_.goalId && !s1.json_.habitId, 'foreign goal/habit stored on new session');
    expectNoLeak(s1, 'create');
    const s2 = await call(study.updateStudySession, bob, { params: { id: bobSessionId }, body: { habitId: aliceHabitId, goalId: aliceGoalId } });
    expectStatus(s2, 200);
    const t1 = await call(study.createStudyTopic, bob, { body: { subject: 'x', title: 'y', linkedGoalId: aliceGoalId } });
    expectStatus(t1, 201);
    expect(!t1.json_.linkedGoalId, 'foreign goal stored on new topic');
    const t2 = await call(study.updateStudyTopic, bob, { params: { id: bobTopicId }, body: { linkedGoalId: aliceGoalId } });
    expectStatus(t2, 200);
    expectNoLeak(t2, 'topic update');
    const stored = await StudySession.findById(bobSessionId);
    expect(!stored.habitId && !stored.goalId, 'foreign goal/habit stored on session');
    expect(!(await StudyTopic.findById(bobTopicId)).linkedGoalId, 'foreign goal stored on topic');
    const bad = await call(study.createStudySession, bob, {
      body: { date: '2026-12-15', subject: 'x', durationMinutes: 10, goalId: 'not-an-id' },
    });
    expectStatus(bad, 400);
  });

  await check('7c. a stale link to a deleted goal does not block editing', async () => {
    const goal = await call(goals.createGoal, bob, { body: { title: 'Temporary goal' } });
    const sess = await call(study.createStudySession, bob, {
      body: { date: '2026-12-15', subject: 'x', durationMinutes: 10, goalId: goal.json_._id },
    });
    expect(String(sess.json_.goalId) === goal.json_._id, 'own goal not linked');
    await call(goals.deleteGoal, bob, { params: { id: goal.json_._id } });
    const edit = await call(study.updateStudySession, bob, {
      params: { id: sess.json_._id },
      body: { durationMinutes: 15, goalId: goal.json_._id },
    });
    expectStatus(edit, 200);
    expect(edit.json_.durationMinutes === 15 && !edit.json_.goalId, 'stale link not cleared or edit not applied');
  });

  // 8
  await check('8. legitimate study workflows still work', async () => {
    const s = await call(study.createStudySession, bob, {
      body: {
        date: '2026-12-15',
        durationMinutes: 40,
        topicId: bobTopicId,
        goalId: bobGoalId,
        habitId: bobHabitId,
      },
    });
    expectStatus(s, 201);
    expect(s.json_.topicId?.title === 'Bob Optics', 'own topic not populated');
    const u = await call(study.updateStudySession, bob, {
      params: { id: s.json_._id },
      body: { durationMinutes: 45, topicId: '', notes: 'done' },
    });
    expectStatus(u, 200);
    expect(u.json_.durationMinutes === 45 && !u.json_.topicId, 'update did not apply');
    const t = await call(study.updateStudyTopic, bob, { params: { id: bobTopicId }, body: { linkedGoalId: bobGoalId, deltaChapter: 1 } });
    expectStatus(t, 200);
    expect(String(t.json_.linkedGoalId) === bobGoalId, 'own goal link not saved');
    const t2 = await call(study.createStudyTopic, bob, { body: { subject: 'Math', title: 'Algebra', linkedGoalId: bobGoalId } });
    expectStatus(t2, 201);
    const d = await call(study.deleteStudySession, bob, { params: { id: s.json_._id } });
    expectStatus(d, 200);
  });

  // 9
  await check('9. legitimate goal and habit workflows still work', async () => {
    const created = await call(goals.createGoal, bob, {
      body: { title: 'Run more', linkedHabits: [bobHabitId], targetCompletions: 10 },
    });
    expectStatus(created, 201);
    const toggled = await call(habits.toggleHabitLog, bob, { params: { id: bobHabitId }, body: { date: '2026-12-15' } });
    expect(toggled.statusCode < 400, `habit toggle failed: ${toggled.statusCode}`);
    const updated = await call(goals.updateGoal, bob, {
      params: { id: created.json_._id },
      body: { title: 'Run a lot', linkedHabitIds: [{ _id: bobHabitId }] },
    });
    expectStatus(updated, 200);
    expect(updated.json_.title === 'Run a lot', 'goal update did not apply');
    const unlinked = await call(goals.updateGoal, bob, { params: { id: created.json_._id }, body: { linkedHabitIds: [] } });
    expectStatus(unlinked, 200);
    expect(unlinked.json_.linkedHabitIds.length === 0, 'habits were not unlinked');
    const list = await call(goals.getGoals, bob);
    expectStatus(list, 200);
    const del = await call(goals.deleteGoal, bob, { params: { id: created.json_._id } });
    expectStatus(del, 200);
  });

  // 10
  await check("10. no response to the other user contains the owner's private fields", async () => {
    for (const [handler, label] of [
      [study.getStudySessions, 'study list'],
      [study.getStudyTopics, 'topic list'],
      [goals.getGoals, 'goal list'],
      [habits.getHabits, 'habit list'],
    ]) {
      const res = await call(handler, bob);
      expectStatus(res, 200);
      expectNoLeak(res, label);
    }
  });

  await mongoose.disconnect();
  await mongod.stop();

  console.log(`\n${passed} passed, ${failures.length} failed`);
  if (failures.length) {
    console.log('FAILED:', failures.join('; '));
    process.exit(1);
  }
  console.log('ALL CROSS-USER REFERENCE TESTS PASSED');
}

run().catch(async (err) => {
  console.error('Suite crashed:', err);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
