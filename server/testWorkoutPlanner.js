// Verifies the workout planner: the week it makes, how it plans the next one, and its API.
// Standalone script: node server/testWorkoutPlanner.js
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

process.env.VERCEL = '1'; // server.js must not start its own listener
process.env.JWT_SECRET = 'planner-test';

const data = await import('./config/workoutPlanData.js');
const P = await import('./utils/workoutPlanner.js');
const { readProfile } = await import('./utils/workoutProfile.js');
const { exerciseById } = await import('./utils/exerciseLibrary.js');
const { default: app } = await import('./server.js');
const { User } = await import('./models/User.js');
const { Workout } = await import('./models/Workout.js');
const { BodyMetric } = await import('./models/BodyMetric.js');
const { WorkoutPlan, WorkoutPlanWeek } = await import('./models/WorkoutPlan.js');

const START = '2026-01-05'; // a Monday
const person = {
  goal: 'build_muscle', experience: 'some', sex: 'male', age: 28, weightKg: 75, heightCm: 175, targetWeightKg: null,
  days: [1, 3, 5], minutes: 60, place: 'gym', extras: [], focus: [], avoid: [], cardio: 'walking', healthCondition: false,
};
const first = (change = {}) => {
  const profile = { ...person, ...change };
  return { profile, week: P.buildWeek({ profile, state: P.firstState(profile), number: 1, startDate: START }) };
};
const strength = (week) => week.days.flatMap((d) => d.exercises).filter((x) => x.kind === 'strength');
const lineOf = (week, id) => strength(week).find((x) => x.id === id);

// Does a week: `how(line)` gives the result of an exercise, `days` how many days were done.
const finish = (week, how = () => ({}), days = week.days.length) => ({
  ...week,
  days: week.days.map((day, i) => (i >= days ? day : {
    ...day, status: 'done', doneOn: day.date,
    exercises: day.exercises.map((x) => ({
      ...x,
      result: x.kind === 'strength'
        ? { done: true, effort: 'right', reps: Array(x.sets).fill(x.reps), ...(x.weightKg ? { weightKg: x.weightKg } : {}), ...how(x) }
        : { done: true, minutes: x.minutes },
    })),
  })),
});
const next = (profile, week, more = {}) => {
  const out = P.reviewWeek({ profile, week, today: P.addDays(week.endDate, 1), ...more });
  return { ...out, week: P.buildWeek({ profile, state: out.state, number: week.number + 1, startDate: out.startDate }) };
};
const totalSets = (week) => strength(week).reduce((sum, x) => sum + x.sets, 0);

const checkWeek = (profile, week, about) => {
  assert.equal(week.days.length, profile.days.length, about);
  const kit = data.kitFor(profile);
  const options = Object.values(data.MOVES).flat();
  for (const day of week.days) {
    assert.ok(profile.days.includes(new Date(`${day.date}T00:00:00Z`).getUTCDay()), about);
    assert.ok(day.date >= week.startDate && day.date <= week.endDate, about);
    assert.ok(day.exercises.length > 0, about);
    assert.ok(day.minutes <= profile.minutes + 8, `${about}: ${day.minutes} minutes`);
    const ids = day.exercises.map((x) => x.id);
    assert.equal(new Set(ids).size, ids.length, `${about}: twice in a day ${ids}`);
  }
  for (const x of strength(week)) {
    const text = `${about}: ${x.id}`;
    assert.ok(kit.has(exerciseById(x.id).equipment), `${text} needs ${x.equipment}`);
    const hurts = options.filter((o) => o.id === x.id).flatMap((o) => o.hurts);
    assert.ok(!hurts.some((area) => profile.avoid.includes(area)), `${text} hurts`);
    assert.ok(x.sets >= 1 && x.sets <= 5 && x.reps >= 4 && x.reps <= 90, `${text} ${x.sets}x${x.reps}`);
    if (x.weightKg !== undefined) assert.ok(x.weightKg > 0 && Number.isFinite(x.weightKg), text);
  }
  for (const { group, sets } of week.muscles) assert.ok(sets <= 26, `${about}: ${sets} sets for ${group}`);
};

const planner = {
  'every exercise a plan can use has a how-to guide': async () => {
    const { guideFor } = await import('../client/src/i18n/exerciseGuides.js');
    const ids = new Set(['tai-chi', ...Object.values(data.MAIN_LIFTS)]);
    for (const list of Object.values(data.MOVES)) for (const x of list) ids.add(x.id);
    for (const list of [...Object.values(data.CARDIO), ...Object.values(data.GYM_CARDIO)]) for (const [id] of list) ids.add(id);
    for (const id of data.LADDERS.flat(3)) if (typeof id === 'string' && exerciseById(id)) ids.add(id);
    assert.deepEqual([...ids].filter((id) => !guideFor(id, 'en')), []);
  },
  'every kind of person gets a week that fits their days, time, equipment and sore joints': () => {
    let count = 0;
    for (const goal of data.GOALS) for (const experience of Object.keys(data.LEVELS)) for (const place of data.PLACES) {
      for (const minutes of data.MINUTES) for (const days of [[1, 4], [0, 1, 2], [1, 2, 4, 6], [0, 1, 3, 4, 5], [1, 2, 3, 4, 5, 6]]) {
        for (const change of [{}, { avoid: ['knees'] }, { avoid: data.PAIN_AREAS, sex: 'female', weightKg: 52 }, { age: 70, healthCondition: true }, { focus: ['arms', 'glutes'], extras: ['band', 'pull-up bar', 'bench'], cardio: 'running' }]) {
          const { profile, week } = first({ goal, experience, place, minutes, days, ...change });
          checkWeek(profile, week, JSON.stringify({ goal, experience, place, minutes, days, ...change }));
          count += 1;
        }
      }
    }
    assert.ok(count > 1000);
  },
  'an hour three times a week gives every muscle about ten sets, in line with the guideline': () => {
    const { week } = first();
    for (const group of ['chest', 'back', 'shoulders', 'quads', 'hamstrings']) assert.ok(week.muscles.find((m) => m.group === group).sets >= 10, group);
  },
  'calves and abs come last in a day, and still get their sets': () => {
    const setsOf = (week, group) => week.muscles.find((m) => m.group === group).sets;
    // A beginner with dumbbells, 3 x 45 minutes: this week used to have no calf exercise and time to spare.
    const { week } = first({ goal: 'lose_fat', experience: 'new', place: 'dumbbells', minutes: 45, age: 30, weightKg: 78, heightCm: 172 });
    assert.ok(setsOf(week, 'calves') >= 2 && strength(week).some((x) => x.move === 'calves'));
    for (const goal of data.GOALS) for (const experience of Object.keys(data.LEVELS)) for (const place of data.PLACES) {
      for (const minutes of data.MINUTES) for (const days of [[1, 4], [1, 3, 5], [1, 2, 4, 5], [1, 2, 3, 4, 5, 6]]) {
        const about = JSON.stringify({ goal, experience, place, minutes, days });
        const made = first({ goal, experience, place, minutes, days });
        if (minutes >= 60) assert.ok(setsOf(made.week, 'calves') > 0 && setsOf(made.week, 'abs') > 0, about);
        // Where there really is no time, the week says so.
        if (!setsOf(made.week, 'calves')) assert.ok(made.week.tips.includes('moreTime'), about);
      }
    }
    // It is still there after months of good weeks.
    let now = { profile: { ...person, goal: 'lose_fat', experience: 'new', place: 'dumbbells', minutes: 45 }, week };
    for (let i = 0; i < 14; i += 1) {
      now = { ...now, week: next(now.profile, finish(now.week)).week };
      assert.ok(setsOf(now.week, 'calves') > 0, `week ${i + 2}`);
    }
  },
  'strength days lie apart, and beginners lift on three days at most': () => {
    const { week } = first({ experience: 'new', days: [1, 2, 3, 4, 5] });
    const lifting = week.days.filter((d) => d.type !== 'cardio').map((d) => d.date);
    assert.deepEqual(lifting, ['2026-01-05', '2026-01-07', '2026-01-09']);
  },
  'a focus muscle gets more sets, a strength plan heavier and fewer reps': () => {
    const sets = (week) => week.muscles.find((m) => m.group === 'chest').sets;
    assert.ok(sets(first({ focus: ['chest'] }).week) > sets(first().week));
    const bench = lineOf(first({ goal: 'strength' }).week, 'barbell-bench-press');
    assert.deepEqual([bench.repsMin, bench.repsMax], [4, 6]);
  },
  'earlier workouts set the first weights': () => {
    const state = P.firstState(person, [{ id: 'barbell-bench-press', weightKg: 80, reps: 8 }, { id: 'barbell-bench-press', weightKg: 60, reps: 8 }]);
    const bench = lineOf(P.buildWeek({ profile: person, state, number: 1, startDate: START }), 'barbell-bench-press');
    assert.deepEqual([bench.weightKg, bench.reps, bench.guess], [80, 8, false]);
  },
  'reps go up first, then the weight, and a set that is too heavy goes down': () => {
    const line = { id: 'barbell-bench-press', name: 'x', move: 'pushAcross', sets: 3, reps: 8, repsMin: 6, repsMax: 10, weightKg: 60 };
    const after = (reps, effort = 'right', number = 5) => P.nextLift(person, P.firstState(person), line, { reps, effort, weightKg: 60 }, number);
    assert.deepEqual(after([8, 8, 8]), { code: 'moreReps', lift: { weightKg: 60, reps: 9 } });
    assert.deepEqual(after([10, 10, 10]), { code: 'heavier', lift: { weightKg: 62.5, reps: 6 } });
    assert.equal(after([10, 10, 10], 'hard').code, 'same');
    assert.equal(after([10, 10]).code, 'same'); // one set short
    assert.deepEqual(after([5, 4, 3], 'hard'), { code: 'lighter', lift: { weightKg: 55, reps: 6 } });
    assert.equal(after([8, 8, 8], 'easy', 1).code, 'heavier'); // the first guess was too light
    // Someone who lifted something else than planned goes on from that.
    assert.equal(P.nextLift(person, P.firstState(person), line, { reps: [8, 8, 8], effort: 'right', weightKg: 50 }, 5).lift.weightKg, 50);
  },
  'without weights the exercise itself gets harder, and easier again': () => {
    const profile = { ...person, place: 'home', experience: 'new' };
    const line = { id: 'knee-push-ups', move: 'pushAcross', sets: 3, reps: 18, repsMin: 8, repsMax: 20 };
    const up = P.nextLift(profile, P.firstState(profile), line, { reps: [20, 20, 20], effort: 'right' });
    assert.deepEqual([up.code, up.id], ['harderMove', 'push-ups']);
    const down = P.nextLift(profile, P.firstState(profile), { ...line, id: 'push-ups', reps: 8 }, { reps: [4, 3, 3], effort: 'hard' });
    assert.deepEqual([down.code, down.id], ['easierMove', 'knee-push-ups']); // no bench at home
    const { week } = first({ place: 'home', experience: 'new' });
    const later = next(profile, finish(week, (x) => (x.id === 'knee-push-ups' ? { reps: Array(x.sets).fill(20) } : {})));
    assert.ok(lineOf(later.week, 'push-ups') && !lineOf(later.week, 'knee-push-ups'));
  },
  'a good week leads to a little more, with the same exercises': () => {
    const { profile, week } = first();
    const out = next(profile, finish(week));
    assert.equal(out.review.decision, 'progress');
    assert.ok(out.state.volume > week.state.volume && out.state.volume <= week.state.volume * 1.1);
    assert.deepEqual(new Set(strength(out.week).map((x) => x.id)), new Set(strength(week).map((x) => x.id)));
    assert.equal(out.week.startDate, '2026-01-12');
  },
  'missed days, tiredness and pain lead to less': () => {
    const { profile, week } = first();
    const missed = next(profile, finish(week, undefined, 1));
    assert.equal(missed.review.decision, 'smaller');
    assert.ok(totalSets(missed.week) < totalSets(week));
    assert.ok(missed.review.notes.some((n) => n.code === 'fewerDays'));

    const tired = next(profile, finish(week, () => ({ effort: 'easy' })), { checkIn: { energy: 'low', soreness: 'high', pain: [] } });
    assert.equal(tired.review.decision, 'easier');
    assert.ok(tired.review.changes.every((c) => c.code === 'same')); // nothing heavier for a tired body

    const sore = next(profile, finish(week), { checkIn: { energy: 'ok', soreness: 'ok', pain: ['knees'] } });
    checkWeek({ ...profile, avoid: ['knees'] }, sore.week, 'sore knees');
    // Once it no longer hurts, those movements are possible again.
    const healed = next(profile, finish(sore.week), { checkIn: { pain: [] } });
    assert.deepEqual(healed.state.pain, []);
  },
  'less really is less, also when a short day has no room for more sets': () => {
    const tired = { checkIn: { energy: 'low', soreness: 'high', pain: [] } };
    for (const minutes of data.MINUTES) {
      for (const place of data.PLACES) {
        for (const days of [[1, 4], [1, 3, 5], [1, 2, 4, 5]]) {
          const about = `${minutes} minutes, ${place}, ${days.length} days`;
          const { profile, week } = first({ minutes, place, days });
          const out = next(profile, finish(week), tired);
          assert.equal(out.review.decision, 'easier', about);
          assert.ok(totalSets(out.week) < totalSets(week), about);
          assert.ok(strength(out.week).every((x) => x.sets >= 1), about);
          const away = next(profile, finish(week), { today: P.addDays(week.endDate, 30) });
          assert.ok(totalSets(away.week) < totalSets(week), about);
          // "The amount stays the same" is true too, and after good weeks the limit no longer matters.
          let now = next(profile, finish(out.week), { checkIn: { energy: 'low', pain: [] } });
          assert.equal(now.review.decision, 'steady', about);
          assert.equal(totalSets(now.week), totalSets(out.week), about);
          const { mostSets, ...free } = now.state;
          assert.ok(mostSets, about);
          let open = { week: { ...now.week, state: free } };
          for (let i = 0; i < 12; i += 1) {
            now = next(profile, finish(now.week));
            open = next(profile, finish(open.week));
          }
          assert.equal(totalSets(now.week), totalSets(open.week), about);
          // Other days or minutes start without the old limit.
          assert.equal(P.adjustState(out.state, profile, { ...profile, minutes: minutes === 75 ? 60 : 75 }).mostSets, undefined);
        }
      }
    }
  },
  'an empty week is repeated, and a long break starts lighter': () => {
    const { profile, week } = first();
    const repeat = next(profile, week);
    assert.equal(repeat.review.decision, 'repeat');
    assert.equal(totalSets(repeat.week), totalSets(week));

    const back = next(profile, finish(week), { today: P.addDays(week.endDate, 30) });
    assert.equal(back.review.decision, 'return');
    assert.equal(back.week.startDate, P.addDays(week.endDate, 30));
    assert.ok(lineOf(back.week, 'barbell-back-squat').weightKg < lineOf(week, 'barbell-back-squat').weightKg);
  },
  'an easy week comes by itself, keeps the weights and is followed by normal training': () => {
    let { profile, week } = first();
    const decisions = [];
    for (let i = 0; i < 8; i += 1) {
      const out = next(profile, finish(week));
      decisions.push(out.review.decision);
      if (out.review.decision === 'easyWeek') {
        assert.ok(totalSets(out.week) <= totalSets(week) * 0.65);
        assert.equal(lineOf(out.week, 'barbell-back-squat').weightKg, out.state.lifts['barbell-back-squat'].weightKg);
      }
      week = out.week;
    }
    assert.deepEqual(decisions, ['progress', 'progress', 'progress', 'progress', 'easyWeek', 'resume', 'progress', 'progress']);
  },
  'body weight steers cardio and food, but only after two weeks of weigh-ins': () => {
    const { profile, week } = first({ goal: 'lose_fat', weightKg: 90, targetWeightKg: 80 });
    const on = (list) => list.map(([day, kg]) => ({ date: P.addDays(START, day), kg }));
    const look = (list) => next(profile, finish(week), { weights: on(list) });
    const codes = (out) => out.review.notes.map((n) => n.code);
    assert.deepEqual(codes(look([[0, 90], [7, 88]])), ['weighMore']);
    const slow = look([[-14, 90], [-7, 90.1], [0, 90], [7, 90]]);
    assert.deepEqual(codes(slow), ['tooSlow']);
    const good = look([[-14, 92], [-7, 91.4], [0, 90.7], [7, 90]]);
    assert.deepEqual(codes(good), ['onPace']);
    assert.ok(slow.state.cardio > good.state.cardio);
    assert.ok(good.review.weeksLeft > 8 && good.review.weeksLeft < 20);
    const fast = look([[-14, 96], [-7, 94], [0, 92], [7, 90]]);
    assert.deepEqual(codes(fast), ['tooFast']);
    assert.ok(fast.state.cardio < good.state.cardio);
    assert.ok(codes(look([[-14, 81], [0, 80], [7, 79.8]])).includes('reached'));
  },
  'months of training stay possible, whatever happens': () => {
    const random = ((seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647)(42);
    const any = (list) => list[Math.floor(random() * list.length)];
    for (let n = 0; n < 150; n += 1) {
      const days = [0, 1, 2, 3, 4, 5, 6].filter(() => random() < 0.6).slice(0, 6);
      if (days.length < 2) continue;
      let { profile, week } = first({
        goal: any(data.GOALS), experience: any(Object.keys(data.LEVELS)), place: any(data.PLACES), minutes: any(data.MINUTES), days,
        age: any([20, 40, 70]), sex: any(['male', 'female']), focus: random() < 0.5 ? [any(data.FOCUS)] : [], avoid: random() < 0.3 ? [any(data.PAIN_AREAS)] : [],
      });
      for (let i = 0; i < 26; i += 1) {
        const strong = random();
        const done = finish(week, (x) => ({ effort: any(['easy', 'right', 'right', 'hard']), reps: Array(x.sets).fill(Math.max(1, Math.round(x.reps * (0.6 + strong * 0.7)))) }), Math.ceil(random() * week.days.length));
        const pain = random() < 0.1 ? [any(data.PAIN_AREAS)] : [];
        const out = next(profile, done, { checkIn: { energy: any(['low', 'ok', 'high']), soreness: any(['low', 'ok', 'high']), pain } });
        checkWeek({ ...profile, avoid: [...profile.avoid, ...pain] }, out.week, `${JSON.stringify(profile)} week ${out.week.number}`);
        assert.ok(out.state.volume >= 0.6 && out.state.volume <= 1.5 && out.state.cardio >= 30 && out.state.cardio <= 300);
        week = JSON.parse(JSON.stringify(out.week));
      }
    }
  },
  'unsafe or unfinished answers are refused': () => {
    const error = (change) => readProfile({ ...person, ...change }).error;
    assert.equal(error({}), undefined);
    assert.match(error({ age: 14 }), /aged 16/);
    assert.match(error({ goal: 'lose_fat', age: 17 }), /under 18/);
    assert.match(error({ goal: 'lose_fat', weightKg: 52 }), /too low/);
    assert.match(error({ goal: 'lose_fat', targetWeightKg: 50 }), /too low/);
    assert.match(error({ goal: 'lose_fat', targetWeightKg: 80 }), /must be lower/);
    assert.match(error({ goal: 'build_muscle', targetWeightKg: 70 }), /must be higher/);
    assert.match(error({ days: [1] }), /between 2 and 6/);
    for (const change of [{ goal: 'x' }, { weightKg: '' }, { heightCm: null }, { minutes: 7 }, { experience: 'constructor' }]) assert.match(error(change), /required/);
    assert.match(readProfile(null).error, /required/);
  },
};

const mongod = await MongoMemoryServer.create();
await mongoose.connect(mongod.getUri());
await WorkoutPlanWeek.createIndexes(); // one of the checks needs the unique index
const server = app.listen(0, '127.0.0.1');
await new Promise((r) => server.once('listening', r));
const call = async (method, url, body, user) => {
  const res = await fetch(`http://127.0.0.1:${server.address().port}/api/workout-plan${url}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(user ? { Authorization: `Bearer ${jwt.sign({ id: user._id }, process.env.JWT_SECRET)}` } : {}) },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
};
const today = new Date().toISOString().slice(0, 10);
const [user, other] = await User.create([
  { name: 'Planner', email: 'planner@example.com', passwordHash: 'planner-test-only' },
  { name: 'Other', email: 'other@example.com', passwordHash: 'planner-test-only' },
]);
const profile = { ...person, days: [0, 2, 4] };
const everything = (day) => Object.fromEntries(day.exercises.map((x) => [x.slot, { done: true, reps: Array(x.sets ?? 0).fill(x.reps), weightKg: x.weightKg, effort: 'right', minutes: x.minutes }]));

const api = {
  'a guest can see a plan, and nothing is saved': async () => {
    const { status, body } = await call('POST', '/preview', { profile, today });
    assert.equal(status, 200);
    assert.equal(body.weeks[0].days.length, 3);
    assert.ok(body.weeks[0].days[0].exercises[0].photo.url);
    assert.equal(body.weeks[0].state, undefined);
    assert.equal(await WorkoutPlan.countDocuments(), 0);
    assert.equal((await call('POST', '/preview', { profile: {} })).status, 400);
    assert.equal((await call('GET', '/')).status, 401);
    assert.equal((await call('POST', '/', { profile })).status, 401);
  },
  'a new plan keeps the measurements of the day': async () => {
    await BodyMetric.create({ userId: user._id, date: today, weightKg: 70, waistCm: 80 });
    const { status, body } = await call('POST', '/', { profile, today }, user);
    assert.equal(status, 201);
    assert.equal(body.plan.protein, 120);
    const metric = await BodyMetric.findOne({ userId: user._id, date: today });
    assert.deepEqual([metric.weightKg, metric.waistCm], [75, 80]);
  },
  'a finished day is in the workout log once, and can be taken back': async () => {
    const { weeks: [week] } = (await call('GET', '/', null, user)).body;
    const day = week.days[0];
    const url = `/weeks/${week._id}/days/${day.date}`;
    const body = { status: 'done', results: everything(day), today };
    assert.equal((await call('PUT', url, body, user)).status, 200);
    assert.equal((await call('PUT', url, body, user)).body.weeks[0].days[0].status, 'done');
    const log = await Workout.find({ userId: user._id });
    assert.equal(log.length, day.exercises.length);
    assert.ok(log.every((w) => w.date === today && w.caloriesBurned > 0 && w.durationMinutes > 0));
    await call('PUT', url, { status: 'planned', today }, user);
    assert.equal(await Workout.countDocuments({ userId: user._id }), 0);
    assert.equal((await call('PUT', url, { status: 'done', results: {}, today }, user)).status, 400);
    assert.equal((await call('PUT', url, { status: 'done', results: { [day.exercises[0].slot]: { done: true, reps: ['x', -4, 1e9], weightKg: 'x' } }, today }, user)).status, 200);
    assert.deepEqual((await WorkoutPlanWeek.findById(week._id)).days[0].exercises[0].result.reps, [600]);
    await call('PUT', url, { status: 'planned', today }, user);
  },
  'nobody else can touch the plan': async () => {
    const week = await WorkoutPlanWeek.findOne({ userId: user._id });
    const url = `/weeks/${week._id}/days/${week.days[0].date}`;
    assert.equal((await call('PUT', url, { status: 'done', results: everything(week.days[0]) }, other)).status, 404);
    assert.equal((await call('GET', '/', null, other)).body.plan, null);
  },
  'an exercise can be swapped, and stays swapped': async () => {
    const { weeks: [week] } = (await call('GET', '/', null, user)).body;
    const line = week.days[0].exercises[0];
    assert.ok(line.swaps.length);
    const swap = (toId) => call('PUT', `/weeks/${week._id}/days/${week.days[0].date}/swap`, { slot: line.slot, toId }, user);
    assert.equal((await swap('walking')).status, 404);
    const { body } = await swap(line.swaps[0].id);
    assert.equal(body.weeks[0].days[0].exercises[0].id, line.swaps[0].id);
    assert.equal((await WorkoutPlanWeek.findById(week._id)).state.choices[line.slot], line.swaps[0].id);
  },
  'the next week comes only after this one, and only once': async () => {
    let { weeks: [week] } = (await call('GET', '/', null, user)).body;
    const go = () => call('POST', '/next', { week: 1, today, checkIn: { weightKg: 74.5, energy: 'high', soreness: 'low', pain: [] } }, user);
    assert.equal((await go()).status, 400);
    for (const day of week.days) await call('PUT', `/weeks/${week._id}/days/${day.date}`, { status: 'done', results: everything(day), today }, user);
    await Promise.all([go(), go(), go()]);
    await go();
    const { body } = await call('GET', '/', null, user);
    assert.deepEqual(body.weeks.map((w) => w.number), [1, 2]);
    assert.equal(body.weeks[1].review.decision, 'progress');
    assert.equal(body.weeks[1].startDate, P.addDays(week.endDate, 1));
    assert.equal(body.weeks[1].days.flatMap((d) => d.exercises).some((x) => x.id === week.days[0].exercises[0].id), true);
    assert.ok(body.weeks[1].review.changes.length);
    // Only exercises that are still in the week are talked about.
    const talksOnlyOfItsOwn = (w) => {
      const ids = w.days.flatMap((d) => d.exercises.map((x) => x.id));
      return w.review.changes.every((c) => ids.includes(c.id));
    };
    assert.ok(talksOnlyOfItsOwn(body.weeks[1]));
    const [first] = body.weeks[1].review.changes;
    assert.equal((await BodyMetric.findOne({ userId: user._id, date: today })).weightKg, 74.5);
    const hurts = (await call('PUT', '/settings', { profile: { ...profile, avoid: ['knees', 'shoulders'] }, today }, user)).body.weeks.at(-1);
    assert.ok(first && talksOnlyOfItsOwn(hurts));
    assert.ok(hurts.review.changes.length < body.weeks[1].review.changes.length);
    // The week that was closed stays as it was.
    assert.equal((await call('PUT', `/weeks/${week._id}/days/${week.days[0].date}`, { status: 'planned' }, user)).status, 409);
  },
  'new settings change a week nobody has started, and otherwise wait': async () => {
    const save = (change) => call('PUT', '/settings', { profile: { ...profile, ...change }, today }, user);
    const now = (await save({ place: 'home', days: [1, 3] })).body;
    assert.equal(now.from, 'now');
    assert.equal(now.weeks.at(-1).days.length, 2);
    assert.ok(now.weeks.at(-1).days.flatMap((d) => d.exercises).every((x) => ['none', 'mat'].includes(x.equipment)));
    const week = now.weeks.at(-1);
    await call('PUT', `/weeks/${week._id}/days/${week.days[0].date}`, { status: 'done', results: everything(week.days[0]), today }, user);
    const later = (await save({ days: [1, 3, 5] })).body;
    assert.equal(later.from, 'next');
    assert.equal(later.weeks.at(-1).days.length, 2);
    assert.equal((await save({ days: [] })).status, 400);
  },
  'ending the plan keeps the workouts': async () => {
    const before = await Workout.countDocuments({ userId: user._id });
    assert.equal((await call('DELETE', '/', null, user)).status, 200);
    assert.equal((await call('GET', '/', null, user)).body.plan, null);
    assert.ok(before > 0 && before === (await Workout.countDocuments({ userId: user._id })));
  },
};

let failures = 0;
for (const [name, check] of Object.entries({ ...planner, ...api })) {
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
console.log(failures ? `\n${failures} planner checks failed` : '\nALL PLANNER CHECKS PASSED');
process.exit(failures ? 1 : 0);
