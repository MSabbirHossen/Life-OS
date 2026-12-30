// Verifies the joined plan: one set of answers and one check-in for the workouts and the meals.
// Standalone script: node server/testPlan.js
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

process.env.VERCEL = '1'; // server.js must not start its own listener
process.env.JWT_SECRET = 'plan-test';

const { FOOD_GOAL, readAnswers } = await import('./utils/planAnswers.js');
const { GOALS } = await import('./config/workoutPlanData.js');
const { proteinGoal, firstState } = await import('./utils/dietPlanner.js');
const W = await import('./utils/workoutPlanner.js');
const { default: app } = await import('./server.js');
const { User } = await import('./models/User.js');
const { Meal } = await import('./models/Meal.js');
const { Workout } = await import('./models/Workout.js');
const { BodyMetric } = await import('./models/BodyMetric.js');
const { DietPlan, DietPlanWeek } = await import('./models/DietPlan.js');
const { WorkoutPlan, WorkoutPlanWeek } = await import('./models/WorkoutPlan.js');

const answers = {
  goal: 'lose_fat', medical: false, meals: true, sex: 'male', age: 32, weightKg: 85, heightCm: 172, targetWeightKg: 76,
  experience: 'some', days: [0, 2, 4], minutes: 60, place: 'gym', extras: [], cardio: 'walking', focus: [], avoid: ['knees'],
  pace: 'gentle', work: 'sitting', cuisine: 'bangladeshi', eats: 'all', leaveOut: ['nuts'], style: 'auto', autoStyle: true, pattern: 'regular', fastDays: [], ramadan: false,
};

const mongod = await MongoMemoryServer.create();
await mongoose.connect(mongod.getUri());
await Promise.all([DietPlanWeek.createIndexes(), WorkoutPlanWeek.createIndexes()]);
const server = app.listen(0, '127.0.0.1');
await new Promise((r) => server.once('listening', r));
const call = async (method, path, body, user) => {
  const res = await fetch(`http://127.0.0.1:${server.address().port}/api${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(user ? { Authorization: `Bearer ${jwt.sign({ id: user._id }, process.env.JWT_SECRET)}` } : {}) },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
};
const today = new Date().toISOString().slice(0, 10);
let people = 0;
const someone = () => User.create({ name: 'Plan', email: `plan${(people += 1)}@example.com`, passwordHash: 'plan-test-only', dailyCalorieGoal: 2345 });
const make = async (user, change = {}) => (await call('POST', '/plan', { answers: { ...answers, ...change }, today }, user)).body;
const save = async (user, change = {}) => (await call('PUT', '/plan', { answers: { ...answers, ...change }, today }, user)).body;
const get = async (user) => (await call('GET', '/plan', undefined, user)).body;
const next = (user, weeks, checkIn = {}) => call('POST', '/plan/next', { weeks, today, checkIn: { medical: false, ...checkIn } }, user);
// Moves everything of a person back in time.
const goBack = async (user, days) => {
  const back = (date) => W.addDays(date, -days);
  const mine = { userId: user._id };
  for (const Model of [WorkoutPlan, DietPlan]) for (const p of await Model.find(mine)) await p.set('startDate', back(p.startDate)).save();
  for (const Model of [WorkoutPlanWeek, DietPlanWeek]) {
    for (const w of await Model.find(mine)) await w.set({ startDate: back(w.startDate), endDate: back(w.endDate), days: w.days.map((d) => ({ ...d, date: back(d.date) })) }).save();
  }
  for (const Model of [Meal, Workout, BodyMetric]) for (const d of await Model.find(mine)) await d.set('date', back(d.date)).save();
};
const finish = async (user, week, day) => {
  const results = Object.fromEntries(day.exercises.map((x) => [x.slot, { done: true, reps: Array(x.sets ?? 0).fill(x.reps), weightKg: x.weightKg, effort: 'right', minutes: x.minutes }]));
  assert.equal((await call('PUT', `/workout-plan/weeks/${week._id}/days/${day.date}`, { status: 'done', results, today }, user)).status, 200);
};
const eat = async (user, week, date = today) =>
  assert.equal((await call('PUT', `/diet-plan/weeks/${week._id}/days/${date}/meals/breakfast`, { eaten: true, today }, user)).status, 200);
const last = (part) => part.weeks.at(-1);
const together = ({ workout, diet }) => assert.deepEqual([last(workout).startDate, last(workout).endDate], [last(diet).startDate, last(diet).endDate]);

const checks = {
  'every goal of the training has one for the food, and both plans get the same body and days': () => {
    for (const goal of GOALS) {
      const { workout, diet, error } = readAnswers({ ...answers, goal, targetWeightKg: null });
      assert.equal(error, undefined);
      assert.deepEqual([workout.goal, diet.purpose, diet.goal], [goal, goal, FOOD_GOAL[goal]]);
      for (const key of ['sex', 'age', 'weightKg', 'heightCm', 'targetWeightKg']) assert.equal(workout[key], diet[key]);
      assert.deepEqual(workout.days, diet.trainDays);
      // Painful joints and foods to leave out are two different lists.
      assert.deepEqual([workout.avoid, diet.avoid], [['knees'], ['nuts']]);
    }
  },
  'building muscle at the same weight gets the protein for it': () => {
    const grams = (goal) => proteinGoal({ ...readAnswers({ ...answers, goal, targetWeightKg: null, autoStyle: false, style: 'balanced' }).diet });
    assert.ok(grams('recomp') > grams('fitness'));
    assert.equal(grams('recomp'), grams('lose_fat'));
  },
  'longer workouts mean more food for them': () => {
    const kcal = (minutes) => firstState(readAnswers({ ...answers, minutes }).diet).training;
    assert.ok(kcal(75) > kcal(30) * 2);
  },
  'a health question without an answer is refused, and an illness means gentle workouts without meals': () => {
    assert.ok(readAnswers({ ...answers, medical: null }).error);
    const { workout, diet } = readAnswers({ ...answers, medical: true });
    assert.deepEqual([workout.healthCondition, diet], [true, null]);
    assert.match(readAnswers({ ...answers, goal: 'fitness', age: 17 }).error, /adults/);
    assert.equal(readAnswers({ ...answers, goal: 'fitness', age: 17, meals: false }).diet, null);
  },
  'with meals, only the food answers to the weight': () => {
    const { workout: profile } = readAnswers(answers);
    const week = W.buildWeek({ profile, state: W.firstState(profile), number: 1, startDate: '2026-07-06' });
    const days = week.days.map((d) => ({ ...d, status: 'done', exercises: d.exercises.map((x) => ({ ...x, result: { done: true, reps: Array(x.sets ?? 0).fill(x.reps), weightKg: x.weightKg, minutes: x.minutes } })) }));
    const weights = [0, 5, 10, 14].map((n) => ({ date: W.addDays('2026-06-29', n), kg: 85 }));
    const look = (fed) => W.reviewWeek({ profile, week: { ...week, days }, weights, today: '2026-07-13', fed });
    const codes = (r) => r.review.notes.map((n) => n.code);
    assert.ok(codes(look(false)).includes('tooSlow'));
    assert.deepEqual(codes(look(true)), []);
    assert.ok(look(true).state.cardio < look(false).state.cardio);
  },
  'a guest gets both, and nothing is saved': async () => {
    const { status, body } = await call('POST', '/plan/preview', { answers, today });
    assert.equal(status, 200);
    together(body);
    assert.equal(body.workout.plan.protein, body.diet.weeks[0].protein);
    assert.equal(body.answers.meals, true);
    assert.equal(await WorkoutPlan.countDocuments() + await DietPlan.countDocuments(), 0);
    assert.equal((await call('GET', '/plan')).status, 401);
    assert.equal((await call('POST', '/plan', { answers })).status, 401);
  },
  'one form makes both, with the same dates, training days, protein and weeks to go': async () => {
    const user = await someone();
    const plan = await make(user);
    together(plan);
    assert.deepEqual(plan.diet.weeks[0].days.filter((d) => d.trains).map((d) => d.date), plan.workout.weeks[0].days.map((d) => d.date));
    assert.equal(plan.workout.plan.protein, plan.diet.weeks[0].protein);
    assert.equal(plan.workout.plan.weeksLeft, plan.diet.plan.weeksLeft);
    // The numbers stay the same after a workout is ticked on its own page.
    const alone = (await call('GET', '/workout-plan', undefined, user)).body;
    assert.equal(alone.plan.protein, plan.diet.weeks[0].protein);
    // The form opens with everything that was answered.
    for (const [key, value] of Object.entries(answers)) if (key !== 'style') assert.deepEqual(plan.answers[key], value, key);
  },
  'other answers change both at once, or both from the next week': async () => {
    const user = await someone();
    const { diet } = await make(user);
    const now = await save(user, { days: [1, 3], goal: 'recomp', targetWeightKg: null });
    assert.equal(now.from, 'now');
    assert.deepEqual([now.workout.plan.profile.goal, now.diet.plan.profile.goal], ['recomp', 'maintain']);
    assert.deepEqual(now.diet.plan.profile.trainDays, [1, 3]);
    together(now);
    await eat(user, diet.weeks[0]);
    const later = await save(user, { days: [1, 3, 5] });
    assert.equal(later.from, 'next');
    assert.equal(last(later.workout).days.length, 2);
    together(later);
  },
  'meals can be added to a plan with workouts, and both weeks run together from then on': async () => {
    const user = await someone();
    await make(user, { meals: false, days: [0, 1, 2, 3, 4, 5] });
    assert.equal((await get(user)).diet.plan, null);
    await goBack(user, 3);
    const { workout } = await get(user);
    await finish(user, workout.weeks[0], workout.weeks[0].days[0]);
    const plan = await save(user);
    together(plan);
    assert.equal(last(plan.workout).number, 2);
    assert.equal(last(plan.workout).startDate, today);
    assert.equal(plan.workout.weeks[0].endDate, W.addDays(today, -1));
    assert.ok(await Workout.countDocuments({ userId: user._id }) > 0);
    // And taken out again: the workouts and the old calorie goal stay.
    const without = await save(user, { meals: false });
    assert.equal(without.diet.plan, null);
    assert.ok(without.workout.plan);
    assert.equal((await User.findById(user._id)).dailyCalorieGoal, 2345);
    assert.deepEqual(without.answers.leaveOut, ['nuts']);
  },
  'one check-in plans both next weeks, once, and not too early': async () => {
    const user = await someone();
    const { workout } = await make(user);
    for (const day of workout.weeks[0].days) await finish(user, workout.weeks[0], day);
    assert.equal((await next(user, { workout: 1, diet: 1 })).status, 400); // all workouts done, but not all meals
    await goBack(user, 7);
    assert.equal((await next(user, { workout: 1, diet: 1 }, { medical: undefined })).status, 400);
    await Promise.all([next(user, { workout: 1, diet: 1 }, { weightKg: 84 }), next(user, { workout: 1, diet: 1 }, { weightKg: 84 })]);
    await next(user, { workout: 1, diet: 1 });
    const plan = await get(user);
    assert.deepEqual([last(plan.workout).number, last(plan.diet).number], [2, 2]);
    together(plan);
    assert.equal(last(plan.workout).startDate, today);
    assert.deepEqual([last(plan.workout).review.done, last(plan.diet).review.trained > 0], [3, true]);
    assert.equal(plan.workout.plan.profile.weightKg, plan.diet.plan.profile.weightKg);
  },
  'an app that is not updated yet cannot pull the two apart for long': async () => {
    const user = await someone();
    const { workout } = await make(user);
    await goBack(user, 7);
    await call('POST', '/workout-plan/next', { week: 1, today, checkIn: {} }, user); // the old check-in: workouts only
    await call('PUT', '/workout-plan/settings', { today, profile: { ...workout.plan.profile, goal: 'build_muscle', targetWeightKg: null, days: [1, 5] } }, user);
    const { workout: w, diet: d } = await get(user);
    assert.deepEqual([last(w).number, last(d).number], [2, 1]);
    const { body } = await next(user, { workout: 2, diet: 1 });
    assert.deepEqual([last(body.workout).number, last(body.diet).number], [2, 2]);
    together(body);
    assert.deepEqual([body.diet.plan.profile.goal, body.diet.plan.profile.trainDays], ['build_muscle', [1, 5]]);
  },
  'a new illness ends the meals and makes the workouts gentler': async () => {
    const user = await someone();
    await make(user);
    await goBack(user, 7);
    const { body } = await next(user, { workout: 1, diet: 1 }, { medical: true });
    assert.deepEqual([body.stopped, body.diet.plan], [true, null]);
    assert.equal(last(body.workout).number, 2);
    assert.equal(body.workout.plan.profile.healthCondition, true);
    assert.equal(body.answers.medical, true);
    assert.equal((await User.findById(user._id)).dailyCalorieGoal, 2345);
    // The same from the settings, in the middle of a week.
    const other = await someone();
    await make(other);
    const saved = await save(other, { medical: true });
    assert.deepEqual([saved.stopped, saved.diet.plan, saved.workout.plan.profile.healthCondition], [true, null, true]);
  },
  'ending ends both, keeps the logs, and the answers are there for the next plan': async () => {
    const user = await someone();
    const { diet } = await make(user);
    await eat(user, diet.weeks[0]);
    const { body } = await call('DELETE', '/plan', undefined, user);
    assert.deepEqual([body.workout.plan, body.diet.plan], [null, null]);
    assert.equal(await Meal.countDocuments({ userId: user._id }), 1);
    assert.equal(body.answers.place, 'gym');
    assert.deepEqual([body.answers.medical, body.answers.meals], [null, true]); // health is asked again
    assert.equal((await User.findById(user._id)).dailyCalorieGoal, 2345);
  },
};

let failures = 0;
for (const [name, check] of Object.entries(checks)) {
  try {
    await check();
    console.log(`✓ ${name}`);
  } catch (error) {
    failures += 1;
    console.log(`✗ ${name}\n${error.stack.split('\n').slice(0, 14).join('\n')}`);
  }
}
server.close();
await mongoose.disconnect();
await mongod.stop();
console.log(failures ? `${failures} failed` : 'All joined plan checks passed');
process.exit(failures ? 1 : 0);
