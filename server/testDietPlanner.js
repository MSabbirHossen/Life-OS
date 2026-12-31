// Verifies the diet planner: the week it makes, how it plans the next one, and its API.
// Standalone script: node server/testDietPlanner.js
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

process.env.VERCEL = '1'; // server.js must not start its own listener
process.env.JWT_SECRET = 'diet-test';

const C = await import('./config/dietPlanData.js');
const D = await import('./utils/dietPlanner.js');
const { readProfile } = await import('./utils/dietProfile.js');
const { addDays, daysBetween } = await import('./utils/workoutPlanner.js');
const { foodById } = await import('./utils/foodLibrary.js');
const { default: app } = await import('./server.js');
const { User } = await import('./models/User.js');
const { Meal } = await import('./models/Meal.js');
const { Workout } = await import('./models/Workout.js');
const { BodyMetric } = await import('./models/BodyMetric.js');
const { DietPlan, DietPlanWeek } = await import('./models/DietPlan.js');
const { WorkoutPlan, WorkoutPlanWeek } = await import('./models/WorkoutPlan.js');

const START = '2026-07-06'; // a Monday, far from Ramadan
const person = {
  goal: 'lose_fat', pace: 'steady', sex: 'male', age: 32, weightKg: 85, heightCm: 172, targetWeightKg: 76, work: 'sitting',
  trainDays: [1, 3, 5], cuisine: 'bangladeshi', eats: 'all', avoid: [], pattern: 'regular', fastDays: [], ramadan: false,
  style: 'auto', medical: false,
};
const read = (change = {}) => {
  const { profile, error } = readProfile({ ...person, ...change });
  assert.equal(error, undefined);
  return profile;
};
const first = (change = {}) => {
  const profile = read(change);
  return { profile, week: D.buildWeek({ profile, state: D.firstState(profile), number: 1, startDate: START }) };
};
const linesOf = (week) => week.days.flatMap((d) => d.meals.flatMap((m) => m.lines));
const optionOf = (line) => Object.values(C.POOLS).flat().find((f) => f.id === line.id);

// A week as it was lived: eats `share` of the plan every day, with one weigh-in at each end.
const lived = (week, { share = 1, days = 7, kg = null, end = kg } = {}) => ({
  eaten: week.days.slice(0, days).map((d) => ({ date: d.date, kcal: d.kcal * share, protein: d.protein * share })),
  weights: kg === null ? [] : [{ date: week.startDate, kg }, { date: week.endDate, kg: end }],
});
const review = (profile, week, more = {}) => D.reviewWeek({ profile, week, today: addDays(week.endDate, 1), workouts: profile.trainDays.map((_, i) => ({ date: addDays(week.startDate, i), kcal: 300 })), ...more });

const planner = {
  'every food of the planner is in the food database, with a sensible portion': () => {
    for (const [role, pool] of Object.entries(C.POOLS)) {
      assert.ok(pool.length, role);
      for (const { id, portion: [low, step, most], has, animal, cuisines } of pool) {
        const f = foodById(id);
        assert.ok(f, `${role}: ${id}`);
        assert.ok(low > 0 && step > 0 && most > low, id);
        assert.ok(has.every((x) => C.LEAVE_OUT.includes(x)) && cuisines.every((c) => C.CUISINES.includes(c)), id);
        if (['Fish', 'Meat', 'Egg'].includes(f.category)) assert.ok(animal, `${id} needs to say it is an animal food`);
      }
    }
  },
  'the energy need follows the published formula': () => {
    assert.equal(D.restingNeed({ sex: 'male', age: 30, heightCm: 180, weightKg: 80 }), 1780);
    assert.equal(D.restingNeed({ sex: 'female', age: 30, heightCm: 165, weightKg: 60 }), 1320.25);
  },
  'every kind of week holds its numbers, and only foods the person eats': () => {
    let days = 0;
    let shortProtein = 0;
    for (const goal of C.GOALS) for (const sex of ['male', 'female']) for (const weightKg of [55, 75, 110]) for (const style of C.STYLES)
      for (const cuisine of C.CUISINES) for (const eats of C.EATS) for (const pattern of C.PATTERNS) {
        const avoid = [[], ['milk', 'nuts'], ['wheat', 'egg'], ['fish', 'soy', 'red meat']][days % 4];
        const { profile, error } = readProfile({ ...person, goal, sex, weightKg, targetWeightKg: null, heightCm: sex === 'male' ? 172 : 158, style, cuisine, eats, pattern, avoid });
        if (error) continue;
        const about = [goal, sex, weightKg, style, cuisine, eats, pattern, avoid].join(' ');
        const week = D.buildWeek({ profile, state: D.firstState(profile), number: 1 + (days % 9), startDate: START });
        assert.equal(week.days.length, 7);
        assert.ok(week.energy.kcal >= (sex === 'male' ? 1500 : 1200), about);
        const planned = week.days.reduce((sum, d) => sum + d.target.kcal, 0) / 7;
        assert.ok(Math.abs(planned - week.energy.kcal) <= 10, `${about}: ${planned} for ${week.energy.kcal}`);
        for (const day of week.days) {
          days += 1;
          assert.ok(day.target.kcal >= week.energy.floor - 10, about);
          assert.ok(Math.abs(day.kcal / day.target.kcal - 1) < 0.1, `${about}: ${day.kcal} for ${day.target.kcal}`);
          assert.ok(day.produce >= 330, `${about}: ${day.produce} g of vegetables and fruit`);
          if (day.protein < week.protein * 0.85) shortProtein += 1;
        }
        for (const line of linesOf(week)) {
          const f = optionOf(line);
          assert.ok(!f.has.some((x) => avoid.includes(x)), `${about}: ${line.id}`);
          if (eats === 'vegan') assert.ok(!f.animal, `${about}: ${line.id}`);
          if (eats === 'vegetarian') assert.ok(!['meat', 'fish'].includes(f.animal), `${about}: ${line.id}`);
          if (eats === 'fish') assert.notEqual(f.animal, 'meat', `${about}: ${line.id}`);
        }
      }
    // Without meat, milk and eggs the highest protein goals are hard to reach.
    assert.ok(shortProtein / days < 0.05, `${shortProtein} of ${days} days have too little protein`);
  },
  'red meat comes twice a week at most': () => {
    for (const style of C.STYLES) assert.ok(linesOf(first({ style }).week).filter((l) => optionOf(l).kind === 'red').length <= 2, style);
  },
  'training days get more food, and the week stays the same': () => {
    const { week } = first();
    const of = (trains) => week.days.filter((d) => d.trains === trains).map((d) => d.target.kcal);
    assert.ok(Math.min(...of(true)) > Math.max(...of(false)));
  },
  'fasting days have suhoor and iftar, and Ramadan is found by its date': () => {
    const { week } = first({ fastDays: [1, 4] });
    assert.deepEqual(week.days.filter((d) => d.fasting).map((d) => d.meals[0].slot), ['suhoor', 'suhoor']);
    assert.equal(D.isRamadan('2027-02-15'), true);
    assert.equal(D.isRamadan('2027-01-01'), false);
    const profile = read({ ramadan: true });
    assert.ok(D.buildWeek({ profile, state: D.firstState(profile), number: 1, startDate: '2027-02-12' }).days.every((d) => d.fasting));
  },
  'a food can be changed for one that does the same job': () => {
    const { profile, week } = first();
    const day = week.days[0];
    const line = day.meals[1].lines.find((l) => l.role === 'main');
    const other = D.alternatives(profile, day, line)[0];
    const { day: changed, from } = D.swapFood(profile, day, line.slot, other.id);
    assert.equal(from, line.id);
    assert.equal(changed.meals[1].lines.find((l) => l.role === 'main').id, other.id);
    assert.ok(Math.abs(changed.protein - day.protein) < 25);
    assert.equal(D.swapFood(profile, day, line.slot, 'cola'), null);
    const state = { ...D.firstState(profile), out: [line.id] };
    for (let number = 1; number < 5; number += 1) {
      assert.ok(linesOf(D.buildWeek({ profile, state, number, startDate: START })).every((l) => l.id !== line.id || l.role !== 'main'));
    }
  },
  'unsafe or unfinished answers are refused': () => {
    const error = (change) => readProfile({ ...person, ...change }).error;
    assert.match(error({ medical: true }), /medical issue/);
    for (const medical of [undefined, null, 'no', 0]) assert.match(error({ medical }), /required/);
    assert.match(error({ age: 17 }), /adults/);
    assert.match(error({ age: 66 }), /from 65/);
    assert.equal(error({ age: 66, goal: 'maintain' }), undefined);
    assert.match(error({ weightKg: 46, goal: 'build_muscle' }), /very low weight/);
    assert.match(error({ weightKg: 56, targetWeightKg: 50 }), /too low/);
    assert.match(error({ targetWeightKg: 90 }), /must be lower/);
    assert.match(error({ goal: 'build_muscle' }), /must be higher/);
    for (const change of [{ goal: 'x' }, { weightKg: '' }, { heightCm: null }, { work: 'constructor' }, { sex: 'x' }]) assert.match(error(change), /required/);
    assert.match(readProfile(null).error, /required/);
  },
  'a goal that is reached stops the diet': () => {
    const { profile, week } = first();
    const out = review(profile, week, lived(week, { kg: 76.4, end: 75.8 }));
    assert.notEqual(out.review.decision, 'reached'); // one low morning is not enough: the average counts
    const there = review(profile, week, lived(week, { kg: 75.5, end: 75 }));
    assert.equal(there.review.decision, 'reached');
    assert.ok(there.state.rest && there.review.kcalNext > week.energy.kcal);
  },
  'losing too fast, or being worn out, never gives less food': () => {
    const { profile, week } = first();
    const weights = [0, 7, 13].map((n, i) => ({ date: addDays(START, n - 7), kg: 85 - i * 1.6 }));
    const fast = review(profile, week, { ...lived(week), weights });
    assert.ok(fast.review.notes.includes('tooFast') && fast.review.change > 0, JSON.stringify(fast.review));
    const tired = review(profile, week, { ...lived(week), checkIn: { hunger: 'high', energy: 'low', follow: 'ok' } });
    assert.equal(tired.review.decision, 'ease');
    assert.ok(tired.review.change >= 40);
  },
  'eating more than planned brings the plan closer, not further down': () => {
    const { profile, week } = first();
    const out = review(profile, week, lived(week, { share: 1.2 }));
    assert.equal(out.review.decision, 'closer');
    assert.ok(out.review.kcalNext > week.energy.kcal && out.review.kcalNext < week.energy.need);
  },
  'a log with holes is never taken for a small need': () => {
    const { profile, week } = first();
    const eaten = Array.from({ length: 21 }, (_, i) => ({ date: addDays(START, i - 14), kcal: week.energy.kcal * 0.8, protein: 90 }));
    const weights = [-14, -7, 0, 6].map((n) => ({ date: addDays(START, n), kg: 85 }));
    const out = review(profile, week, { eaten, weights });
    assert.ok(out.review.notes.includes('gapInLog'), JSON.stringify(out.review));
    assert.ok(out.review.change >= -50);
  },
  'workouts change the food of the next week': () => {
    const { profile, week } = first();
    const none = review(profile, week, { ...lived(week), workouts: [] });
    const many = review(profile, week, { ...lived(week), workouts: [0, 1, 2, 3, 4].map((n) => ({ date: addDays(START, n), kcal: 600 })) });
    assert.ok(none.review.notes.includes('trainedLess') && many.review.notes.includes('trainedMore'));
    assert.ok(none.review.kcalNext < many.review.kcalNext);
  },
  'after ten weeks of losing there is a week off, and then it goes on': () => {
    const { profile, week } = first();
    const out = review(profile, { ...week, state: { ...week.state, lowWeeks: 9 } }, lived(week));
    assert.equal(out.review.decision, 'break');
    const off = D.buildWeek({ profile, state: out.state, number: 2, startDate: out.startDate });
    assert.ok(Math.abs(off.energy.kcal - off.energy.need) <= 5);
    assert.equal(review(profile, off, lived(off)).review.decision, 'resume');
  },
  // The point of it all: people whose body does not follow the formula still arrive.
  'people reach their goal, whatever their real need and however they log': () => {
    const cases = [
      { goal: 'lose_fat', targetWeightKg: 78, real: 1 },
      { goal: 'lose_fat', targetWeightKg: 78, real: 0.88 },
      { goal: 'lose_fat', targetWeightKg: 78, real: 1.12 },
      { goal: 'lose_fat', targetWeightKg: 78, real: 1, written: 0.85 }, // forgets some food in the log
      { goal: 'lose_fat', targetWeightKg: 78, real: 0.9, written: 0 }, // logs nothing, only steps on the scale
      { goal: 'build_muscle', targetWeightKg: 89, real: 1.1 },
      { goal: 'build_muscle', targetWeightKg: 89, real: 0.9 },
    ];
    for (const { real, written = 1, ...change } of cases) {
      const about = JSON.stringify({ real, written, ...change });
      let profile = read(change);
      let kg = profile.weightKg;
      let state = D.firstState(profile);
      let startDate = START;
      const eaten = [];
      const weights = [];
      let weeks = 0;
      const wobble = [0.4, -0.3, 0.1, -0.5, 0.3, 0.2, -0.2];
      for (let number = 1; number <= 45; number += 1) {
        const week = D.buildWeek({ profile, state, number, startDate });
        const from = kg;
        for (const [i, day] of week.days.entries()) {
          const need = D.restingNeed({ ...profile, weightKg: kg }) * C.WORK[profile.work] * real + 100;
          kg += (day.kcal - need) / 7700;
          if (written) eaten.push({ date: day.date, kcal: day.kcal * written, protein: day.protein });
          if (i % 3 === 0) weights.push({ date: day.date, kg: kg + wobble[(i + number) % 7] });
        }
        assert.ok(((kg - from) / from) * 100 > -1.3, `${about}: ${(kg - from).toFixed(2)} kg in week ${number}`);
        const out = review(profile, week, { eaten, weights });
        if (out.review.decision === 'reached') { weeks = number; break; }
        ({ state, startDate } = out);
        profile = { ...profile, weightKg: out.review.weightKg ?? profile.weightKg };
      }
      assert.ok(weeks, `${about} is still at ${kg.toFixed(1)} kg`);
      console.log(`  ${about}: ${weeks} weeks`);
    }
  },
  'nothing in the planner calls an AI': () => {
    for (const file of ['utils/dietPlanner.js', 'utils/dietProfile.js', 'config/dietPlanData.js', 'controllers/dietPlanController.js']) {
      assert.doesNotMatch(readFileSync(new URL(file, import.meta.url), 'utf8'), /fetch\(|axios|openai|anthropic|gemini/i, file);
    }
  },
};

const mongod = await MongoMemoryServer.create();
await mongoose.connect(mongod.getUri());
// One of the checks needs the unique indexes.
await DietPlanWeek.createIndexes();
await WorkoutPlanWeek.createIndexes();
const server = app.listen(0, '127.0.0.1');
await new Promise((r) => server.once('listening', r));
const callAt = async (path, method, body, user) => {
  const res = await fetch(`http://127.0.0.1:${server.address().port}/api${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(user ? { Authorization: `Bearer ${jwt.sign({ id: user._id }, process.env.JWT_SECRET)}` } : {}) },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
};
// The plan itself is made with the workouts (/plan), its meals are ticked and changed on /diet-plan.
const training = { experience: 'some', place: 'home', minutes: 45, cardio: 'walking', meals: true };
const call = async (method, url, { profile, week, ...body } = {}, user = undefined) => {
  if (url.startsWith('/weeks/')) return callAt(`/diet-plan${url}`, method, body, user);
  const answers = profile && { ...training, ...profile, days: profile.trainDays, avoid: [], leaveOut: profile.avoid };
  const sent = method === 'GET' ? undefined : { ...body, ...(answers ? { answers } : {}), ...(week ? { weeks: { workout: week, diet: week } } : {}) };
  const res = await callAt(`/plan${url.replace('/settings', '')}`, method, sent, user);
  return { status: res.status, body: { ...res.body, ...res.body.diet } };
};
const today = new Date().toISOString().slice(0, 10);
const [user, other] = await User.create([
  { name: 'Diet', email: 'diet@example.com', passwordHash: 'diet-test-only', dailyCalorieGoal: 2345 },
  { name: 'Other', email: 'other@example.com', passwordHash: 'diet-test-only' },
]);
const goalOf = async () => (await User.findById(user._id)).dailyCalorieGoal;
// Moves the plan, its weeks and what was logged back in time.
const goBack = async (days) => {
  const back = (date) => addDays(date, -days);
  for (const Model of [DietPlan, WorkoutPlan]) for (const plan of await Model.find({ userId: user._id, active: true })) await plan.set('startDate', back(plan.startDate)).save();
  for (const w of [...await DietPlanWeek.find({ userId: user._id }), ...await WorkoutPlanWeek.find({ userId: user._id })]) {
    await w.set({ startDate: back(w.startDate), endDate: back(w.endDate), days: w.days.map((d) => ({ ...d, date: back(d.date) })) }).save();
  }
  for (const Model of [Meal, Workout, BodyMetric]) {
    for (const doc of await Model.find({ userId: user._id })) await doc.set('date', back(doc.date)).save();
  }
};

const api = {
  'a guest can see a plan, and nothing is saved': async () => {
    const { status, body } = await call('POST', '/preview', { profile: person, today });
    assert.equal(status, 200);
    assert.equal(body.weeks[0].days.length, 7);
    assert.ok(body.weeks[0].days[0].meals[0].lines[0].photo.url);
    assert.equal(body.weeks[0].state, undefined);
    assert.equal(await DietPlan.countDocuments(), 0);
    assert.equal((await call('POST', '/preview', { profile: { ...person, medical: true } })).body.plan, null);
    assert.equal((await call('GET', '/')).status, 401);
    assert.equal((await call('POST', '/', { profile: person })).status, 401);
  },
  'whoever has a medical issue gets no plan': async () => {
    const { body } = await call('POST', '/', { profile: { ...person, medical: true }, today }, user);
    assert.equal(body.plan, null);
    assert.equal(body.workout.plan.profile.healthCondition, true);
    assert.match(readProfile({ ...person, medical: true }).error, /needs a doctor/);
    assert.equal(await DietPlan.countDocuments(), 0);
  },
  'a new plan sets the calorie goal and the weight of the day': async () => {
    await BodyMetric.updateOne({ userId: user._id, date: today }, { weightKg: 70, waistCm: 80 }, { upsert: true });
    const { status, body } = await call('POST', '/', { profile: person, today }, user);
    assert.equal(status, 201);
    assert.equal(await goalOf(), body.weeks[0].energy.kcal);
    const metric = await BodyMetric.findOne({ userId: user._id, date: today });
    assert.deepEqual([metric.weightKg, metric.waistCm], [85, 80]);
    assert.ok(body.plan.weeksLeft > 10);
  },
  'the protein, carbs and fat goals of the Food page follow the plan': async () => {
    const goals = async (date, who = user) => (await callAt(`/summary?date=${date}`, 'GET', null, who)).body.macroGoals;
    const { days, energy } = (await call('GET', '/', undefined, user)).body.weeks[0];
    for (const { date, protein, carbs, fat } of [days[0], days[3]]) {
      assert.deepEqual(await goals(date), { protein: Math.round(protein), carbs: Math.round(carbs), fat: Math.round(fat) });
    }
    const mean = Math.round(days.reduce((sum, d) => sum + d.protein, 0) / days.length);
    assert.equal((await goals(addDays(today, 9))).protein, mean); // the next week is not planned yet
    assert.equal(await goals(addDays(today, -1)), null);
    assert.equal(await goals(today, other), null);
    // Another calorie goal, chosen by the user, comes with its own split.
    await User.updateOne({ _id: user._id }, { dailyCalorieGoal: energy.kcal + 100 });
    assert.equal(await goals(today), null);
    await User.updateOne({ _id: user._id }, { dailyCalorieGoal: energy.kcal });
  },
  'a meal that was eaten is in the food log once, and can be taken back': async () => {
    const { weeks: [week] } = (await call('GET', '/', undefined, user)).body;
    const url = `/weeks/${week._id}/days/${today}/meals/breakfast`;
    const eat = (eaten) => call('PUT', url, { eaten, today }, user);
    await eat(true);
    const { body } = await eat(true);
    assert.equal(body.weeks[0].days[0].meals[0].eaten, true);
    const meals = await Meal.find({ userId: user._id });
    assert.equal(meals.length, 1);
    assert.equal(meals[0].mealType, 'Breakfast');
    assert.equal(meals[0].totalCalories, week.days[0].meals[0].lines.reduce((sum, l) => sum + l.kcal, 0));
    assert.equal(body.weeks[0].days[0].eaten.kcal, meals[0].totalCalories);
    assert.equal((await call('PUT', `/weeks/${week._id}/days/${week.days[3].date}/meals/lunch`, { eaten: true, today }, user)).status, 400);
    assert.equal((await call('PUT', url.replace('breakfast', 'x'), { eaten: true, today }, user)).status, 404);
    // Deleted on the Food page: no longer ticked here.
    await callAt(`/meals/${meals[0]._id}`, 'DELETE', null, user);
    assert.equal((await call('GET', '/', undefined, user)).body.weeks[0].days[0].meals[0].eaten, false);
  },
  'nobody else can touch the plan': async () => {
    const week = await DietPlanWeek.findOne({ userId: user._id });
    assert.equal((await call('PUT', `/weeks/${week._id}/days/${today}/meals/breakfast`, { eaten: true, today }, other)).status, 404);
    assert.equal((await call('GET', '/', undefined, other)).body.plan, null);
  },
  'a food can be swapped, but not in a meal that was eaten': async () => {
    const { weeks: [week] } = (await call('GET', '/', undefined, user)).body;
    const line = week.days[0].meals[1].lines.find((l) => l.role === 'main');
    const swap = (toId) => call('PUT', `/weeks/${week._id}/days/${today}/swap`, { slot: line.slot, toId }, user);
    assert.equal((await swap('cola')).status, 404);
    const { body } = await swap(line.swaps[0].id);
    assert.equal(body.weeks[0].days[0].meals[1].lines.find((l) => l.role === 'main').id, line.swaps[0].id);
    assert.deepEqual((await DietPlanWeek.findById(week._id)).state.out, [line.id]);
    await call('PUT', `/weeks/${week._id}/days/${today}/meals/lunch`, { eaten: true, today }, user);
    assert.equal((await swap(line.id)).status, 409);
    await call('PUT', `/weeks/${week._id}/days/${today}/meals/lunch`, { eaten: false, today }, user);
  },
  'new settings change a week nobody has started, and otherwise wait': async () => {
    const save = (change) => call('PUT', '/settings', { profile: { ...person, ...change }, today }, user);
    const now = (await save({ eats: 'vegetarian' })).body;
    assert.equal(now.from, 'now');
    assert.ok(linesOf(now.weeks[0]).every((l) => !['meat', 'fish'].includes(optionOf(l).animal)));
    await call('PUT', `/weeks/${now.weeks[0]._id}/days/${today}/meals/breakfast`, { eaten: true, today }, user);
    assert.equal((await save({})).body.from, 'next');
    assert.equal((await save({ medical: null })).status, 400);
  },
  'the next week comes only after this one, only once, and from the results': async () => {
    const go = (more = {}) => call('POST', '/next', { week: 1, today, checkIn: { weightKg: 84.4, hunger: 'ok', energy: 'ok', follow: 'ok', medical: false, ...more } }, user);
    assert.equal((await go()).status, 400);
    await goBack(7);
    const week = (await call('GET', '/', undefined, user)).body.weeks[0];
    for (const day of week.days) for (const meal of day.meals) await call('PUT', `/weeks/${week._id}/days/${day.date}/meals/${meal.slot}`, { eaten: true, today }, user);
    await Workout.create({ userId: user._id, date: addDays(today, -3), name: 'Running', trackingType: 'duration', durationMinutes: 40, caloriesBurned: 400 });
    assert.equal((await go({ medical: undefined })).status, 400);
    await Promise.all([go(), go(), go()]);
    await go();
    const { body } = await call('GET', '/', undefined, user);
    assert.deepEqual(body.weeks.map((w) => w.number), [1, 2]);
    const { review: r, startDate, energy } = body.weeks[1];
    assert.equal(startDate, today);
    assert.deepEqual([r.logged, r.trained, r.burned], [7, 1, 400]);
    assert.ok(Math.abs(r.kcal - r.kcalTarget) < 100);
    assert.equal(await goalOf(), energy.kcal);
    assert.equal(r.kcalNext, energy.kcal);
    assert.equal((await call('PUT', `/weeks/${week._id}/days/${week.days[0].date}/meals/breakfast`, { eaten: false }, user)).status, 409);
  },
  'ending the plan keeps the meals and brings the old goal back': async () => {
    const before = await Meal.countDocuments({ userId: user._id });
    assert.equal((await call('DELETE', '/', undefined, user)).body.plan, null);
    assert.ok(before > 20 && before === (await Meal.countDocuments({ userId: user._id })));
    assert.equal(await goalOf(), 2345);
    assert.equal((await callAt(`/summary?date=${today}`, 'GET', null, user)).body.macroGoals, null);
  },
  'a new illness ends the plan at once': async () => {
    await call('POST', '/', { profile: person, today }, user);
    const { body } = await call('POST', '/next', { week: 1, today, checkIn: { medical: true } }, user);
    assert.deepEqual([body.plan, body.stopped], [null, true]);
    await call('POST', '/', { profile: person, today }, user);
    const settings = (await call('PUT', '/settings', { profile: { ...person, medical: true }, today }, user)).body;
    assert.deepEqual([settings.plan, settings.stopped], [null, true]);
    assert.equal(await DietPlan.countDocuments({ active: true }), 0);
    assert.equal(await goalOf(), 2345);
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
console.log(failures ? `\n${failures} diet planner checks failed` : '\nALL DIET PLANNER CHECKS PASSED');
process.exit(failures ? 1 : 0);
