// Verifies the exercise database, its public API, the exercise search and the calorie sums. Standalone script: node server/testExercises.js
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

process.env.VERCEL = '1'; // server.js must not start its own listener
process.env.JWT_SECRET = 'exercises-test';

const { EXERCISE_LIBRARY, exerciseByName, searchExercises } = await import('./utils/exerciseLibrary.js');
const { EXERCISE_PHOTOS } = await import('./config/exercisePhotos.js');
const { calculateWorkoutCalories, setsMinutes } = await import('./config/workoutDataset.js');
const { QUICK_EXERCISES } = await import('../client/src/config/quickExercises.js');
const page = await import('../client/src/utils/workoutCalories.js');
const { default: app } = await import('./server.js');
const { User } = await import('./models/User.js');
const { WorkoutType } = await import('./models/WorkoutType.js');
const { BodyMetric } = await import('./models/BodyMetric.js');

const compendium = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, '../scripts/workouts/sources/compendium-2024.json'), 'utf8'));

const server = app.listen(0, '127.0.0.1');
await new Promise((r) => server.once('listening', r));
const call = async (url, headers, body) => {
  const res = await fetch(`http://127.0.0.1:${server.address().port}/api${url}`, {
    method: body ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
};
const names = (q, options) => searchExercises(q, options).exercises.map((e) => e.name);

let mongod;
const checks = {
  'every exercise has three names, muscles, a usual amount and an official calorie value': () => {
    assert.ok(EXERCISE_LIBRARY.length >= 280);
    for (const key of ['id', 'name', 'bn', 'ar']) assert.equal(new Set(EXERCISE_LIBRARY.map((e) => e[key])).size, EXERCISE_LIBRARY.length, key);
    for (const e of EXERCISE_LIBRARY) {
      assert.equal(e.met, compendium[e.ref].met, `${e.name} ${e.ref}`);
      assert.ok(e.muscles.length && e.equipment, e.name);
      if (e.trackingType === 'sets_reps') assert.ok(e.defaultSets > 0 && e.defaultReps > 0 && e.defaultWeight >= 0, e.name);
      else assert.ok(e.defaultDuration > 0, e.name);
    }
  },
  'the quick exercises on the page have the same values': () => {
    for (const quick of QUICK_EXERCISES) {
      const { bn, ar, ...known } = exerciseByName(quick.name);
      assert.deepEqual(JSON.parse(JSON.stringify(quick)), JSON.parse(JSON.stringify(known)));
    }
  },
  'every exercise has a picture, and every photo has a credit': () => {
    const folder = path.resolve(import.meta.dirname, '../client/public/exercises');
    for (const e of EXERCISE_LIBRARY) assert.ok(EXERCISE_PHOTOS[e.id], `${e.name} has no picture`);
    for (const [id, photo] of Object.entries(EXERCISE_PHOTOS)) {
      assert.ok(EXERCISE_LIBRARY.some((e) => e.id === id), id);
      assert.ok(fs.existsSync(path.join(folder, `${id}.webp`)), id);
      assert.ok(photo.drawing || photo.licence && /^https:\/\/(commons\.wikimedia\.org|wger\.de|github\.com\/everkinetic)\//.test(photo.page), id);
    }
  },
  'every picture is a drawing, not a photo of a real person': () => {
    for (const [id, photo] of Object.entries(EXERCISE_PHOTOS)) assert.ok(photo.drawing || photo.artist === 'Everkinetic', id);
  },
  'the calories follow MET × weight × hours, and the page gives the same answer': () => {
    assert.equal(calculateWorkoutCalories({ met: 9.3, trackingType: 'duration', weightKg: 70, durationMinutes: 30 }), 326);
    assert.equal(setsMinutes(4, 10), 520 / 60);
    assert.equal(calculateWorkoutCalories({ met: 3.5, trackingType: 'sets_reps', weightKg: 70, sets: 4, reps: 10 }), 35);
    for (const e of EXERCISE_LIBRARY) {
      const amount = { ...e, weightKg: 83, sets: e.defaultSets, reps: e.defaultReps, durationMinutes: e.defaultDuration };
      assert.equal(calculateWorkoutCalories(amount), page.calculateWorkoutCalories(amount), e.name);
    }
    for (const target of ['Muscle', 'Cardio', 'Sports', 'Flexibility']) {
      const own = { target, trackingType: 'duration', weightKg: 70, durationMinutes: 60 };
      assert.ok(calculateWorkoutCalories(own) > 0);
      assert.equal(calculateWorkoutCalories(own), page.calculateWorkoutCalories(own));
    }
  },
  'finds exercises in three languages, by muscle and in other spellings': () => {
    for (const q of ['pushup', 'push up', 'press-ups', 'বুকডন', 'تمرين الضغط']) assert.equal(names(q)[0], 'Push-ups', q);
    for (const q of ['squat', 'স্কোয়াট']) assert.equal(names(q)[0], 'Barbell Back Squat', q);
    for (const q of ['chest', 'বুক', 'الصدر']) assert.equal(names(q)[0], 'Barbell Bench Press', q);
    for (const q of ['legs', 'পা', 'back', 'পিঠ', 'الظهر']) assert.ok(names(q).length === 10, q);
    assert.match(names('bike')[0], /Cycling/);
    assert.equal(names('zzzz').length, 0);
    assert.equal(exerciseByName('Pull-ups / Chin-ups').name, 'Pull-ups'); // as older records call it
  },
  'the public API needs neither an account nor the database': async () => {
    const { status, body } = await call('/exercises?target=Sports&limit=3');
    assert.deepEqual([status, body.exercises.length, body.exercises.every((e) => e.target === 'Sports')], [200, 3, true]);
    assert.notEqual((await call('/exercises?target=Sports&limit=3&offset=3')).body.exercises[0].id, body.exercises[0].id);
    const chest = (await call('/exercises?muscle=chest&equipment=dumbbells')).body.exercises;
    assert.ok(chest.length > 2 && chest.every((e) => e.muscles.includes('chest') && e.equipment === 'dumbbells'));
    assert.equal((await call('/exercises/push-ups')).body.name, 'Push-ups');
    assert.equal((await call('/exercises/nothing')).status, 404);
    assert.equal((await call('/exercises?target=x')).status, 400);
    assert.equal((await call('/exercises?muscle=toString')).status, 400);
    assert.equal((await call('/exercises?q[a]=1&limit=-4')).status, 200);
  },
  'the search in the app puts the user\'s own sets first, and a workout gets the right calories': async () => {
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());
    const user = await User.create({ name: 'Exercise Tester', email: 'exercises@example.com' });
    const headers = { Authorization: `Bearer ${jwt.sign({ id: user._id }, process.env.JWT_SECRET)}` };
    const search = async (q) => (await call(`/workout-types/search?q=${encodeURIComponent(q)}`, headers)).body;

    assert.ok((await search('')).length >= 8);
    await WorkoutType.create({ userId: user._id, name: 'Push-ups', defaultSets: 5, defaultReps: 25 });
    await WorkoutType.create({ userId: user._id, name: 'Rooftop Routine (hard)', trackingType: 'duration', target: 'Cardio' });
    const found = await search('বুকডন');
    assert.deepEqual([found[0].name, found[0].defaultSets, found[0].met, found[0].source], ['Push-ups', 5, 3.8, 'user']);
    assert.equal(found.filter((e) => e.name === 'Push-ups').length, 1);
    assert.equal((await search('routine (h'))[0].name, 'Rooftop Routine (hard)');

    await BodyMetric.create({ userId: user._id, date: '2026-01-01', weightKg: 80 });
    const log = async (body) => (await call('/workouts', headers, { date: '2026-01-02', ...body })).body;
    const run = await log({ name: 'Outdoor Running (6 mph / 10 km/h)', trackingType: 'duration', durationMinutes: 30, target: 'Cardio' });
    assert.deepEqual([run.caloriesBurned, run.durationMinutes, run.sets], [372, 30, 0]);
    const press = await log({ name: 'Barbell Bench Press', trackingType: 'sets_reps', sets: 4, reps: 10 });
    assert.deepEqual([press.caloriesBurned, press.durationMinutes], [40, 9]);
    const own = await log({ name: 'Rooftop Routine (hard)', trackingType: 'duration', durationMinutes: 60, target: 'Cardio' });
    assert.equal(own.caloriesBurned, 584);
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
await mongod?.stop();
console.log(failures ? `\n${failures} exercise checks failed` : '\nALL EXERCISE CHECKS PASSED');
process.exit(failures ? 1 : 0);
