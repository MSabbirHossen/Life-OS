import { syncAutoHabits } from '../utils/autoHabits.js';
import mongoose from 'mongoose';
import { WorkoutPlan, WorkoutPlanWeek } from '../models/WorkoutPlan.js';
import { Workout } from '../models/Workout.js';
import { BodyMetric } from '../models/BodyMetric.js';
import { PAIN_AREAS } from '../config/workoutPlanData.js';
import { calculateWorkoutCalories } from '../config/workoutDataset.js';
import { exerciseById, exerciseByName } from '../utils/exerciseLibrary.js';
import { readProfile } from '../utils/workoutProfile.js';
import { readBody, saveBody, withBody } from '../utils/bodyProfile.js';
import {
  WEIGHT_RANGE, addDays, adjustState, alternatives, buildWeek, cardioCredit, daysBetween, firstState, minutesOf,
  proteinFor, reviewWeek, swapLine, weeksToTarget,
} from '../utils/workoutPlanner.js';

const isDate = (text) => typeof text === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(text) && !Number.isNaN(Date.parse(text));

/** The user's own date. It can only be a day away from the server's. */
const todayFrom = (value) => {
  const here = new Date().toISOString().slice(0, 10);
  return isDate(value) && Math.abs(daysBetween(here, value)) <= 1 ? value : here;
};

const fail = (res, error, message) => {
  console.error('[Workout plan]:', error);
  res.status(500).json({ message });
};

// ---------------------------------------------------------------- answers

const withPhotos = (days, profile, state) =>
  days.map((day) => ({
    ...day,
    exercises: day.exercises.map((line) => {
      const others = line.kind === 'strength' && day.status === 'planned' && state
        ? alternatives(profile, state, line.move, day.exercises.map((x) => x.id)).slice(0, 6)
        : [];
      return {
        ...line,
        photo: exerciseById(line.id)?.photo,
        swaps: others.map(({ id }) => ({ id, name: exerciseById(id).name, photo: exerciseById(id).photo })),
      };
    }),
  }));

const weekFor = (week, profile, open) => {
  const { state, ...rest } = week.toObject ? week.toObject() : week;
  // An exercise that left the week (a sore joint, a swap, new settings) has no news to tell.
  const ids = new Set(week.days.flatMap((d) => d.exercises.map((x) => x.id)));
  const review = rest.review && { ...rest.review, changes: rest.review.changes.filter((c) => ids.has(c.id)) };
  return { ...rest, review, days: withPhotos(week.days, profile, open ? state : null) };
};

const planFor = (profile, extra = {}) => ({
  ...extra,
  profile,
  protein: proteinFor(profile, profile.weightKg),
  weightRange: WEIGHT_RANGE[profile.goal] ?? null,
  weeksLeft: weeksToTarget(profile, profile.weightKg),
});

const answer = async (plan) => {
  if (!plan) return { plan: null, weeks: [], history: [] };
  const all = await WorkoutPlanWeek.find({ planId: plan._id, userId: plan.userId }).select('number startDate endDate easyWeek review').sort({ number: 1 }).lean();
  const profile = withBody(plan.profile, await readBody(plan.userId));
  const recent = await WorkoutPlanWeek.find({ planId: plan._id, userId: plan.userId }).sort({ number: -1 }).limit(4);
  return {
    plan: planFor(profile, { _id: plan._id, startDate: plan.startDate }),
    weeks: recent.reverse().map((week, i, list) => weekFor(week, profile, i === list.length - 1)),
    history: all,
  };
};

const activePlan = (userId) => WorkoutPlan.findOne({ userId, active: true }).sort({ createdAt: -1 });
const lastWeek = (plan) => WorkoutPlanWeek.findOne({ planId: plan._id, userId: plan.userId }).sort({ number: -1 });

// The week that was asked for, if it may still be changed. Answers the request otherwise.
const openWeek = async (req, res) => {
  const plan = await activePlan(req.user._id);
  const week = plan && mongoose.isValidObjectId(req.params.id) ? await lastWeek(plan) : null;
  if (!week) {
    res.status(404).json({ message: 'Workout plan not found' });
    return {};
  }
  if (String(week._id) !== req.params.id) {
    res.status(409).json({ message: 'This week is closed' });
    return {};
  }
  const day = week.days.find((d) => d.date === req.params.date);
  if (!day) {
    res.status(404).json({ message: 'Workout day not found' });
    return {};
  }
  return { plan, week, day };
};

// ---------------------------------------------------------------- what the user logged elsewhere

const saveWeight = (userId, date, weightKg) =>
  // Only the weight: other measurements of that day stay.
  BodyMetric.updateOne({ userId, date }, { $set: { weightKg } }, { upsert: true });

const bodyOf = ({ sex, age, heightCm, weightKg, targetWeightKg }) => ({ sex, age, heightCm, weightKg, ...(targetWeightKg ? { targetWeightKg } : {}) });

const liftHistory = async (userId, today) => {
  const workouts = await Workout.find({ userId, trackingType: 'sets_reps', date: { $gte: addDays(today, -90), $lte: today } })
    .sort({ date: -1, createdAt: -1 }).limit(500).lean();
  return workouts.map((w) => ({ id: exerciseByName(w.name)?.id, weightKg: w.weight, reps: w.reps })).filter((w) => w.id);
};

const weighIns = async (userId, today) => {
  const metrics = await BodyMetric.find({ userId, weightKg: { $gt: 0 }, date: { $gte: addDays(today, -28), $lte: today } }).lean();
  return metrics.map((m) => ({ date: m.date, kg: m.weightKg }));
};

// Cardio and sport outside the plan, in moderate minutes.
const cardioOutsidePlan = async (userId, from, to) => {
  const workouts = await Workout.find({
    userId, date: { $gte: from, $lte: to }, target: { $in: ['Cardio', 'Sports'] }, planWeekId: { $exists: false },
  }).lean();
  return workouts.reduce((sum, w) => sum + w.durationMinutes * cardioCredit(exerciseByName(w.name)?.met ?? 4), 0);
};

// ---------------------------------------------------------------- requests

/** A first week for anyone, without an account. Nothing is saved. */
export const previewPlan = (req, res) => {
  const { profile, error } = readProfile(req.body?.profile);
  if (error) return res.status(400).json({ message: error });
  const { state, ...week } = buildWeek({ profile, state: firstState(profile), number: 1, startDate: todayFrom(req.body.today) });
  return res.json({
    plan: planFor(profile),
    weeks: [{ ...week, _id: 'guest', review: null, days: withPhotos(week.days, profile, null) }],
    history: [],
  });
};

export const getPlan = async (req, res) => {
  try {
    res.json(await answer(await activePlan(req.user._id)));
  } catch (error) {
    fail(res, error, 'Failed to load the workout plan');
  }
};

export const createPlan = async (req, res) => {
  try {
    const { profile, error } = readProfile(req.body?.profile);
    if (error) return res.status(400).json({ message: error });
    const userId = req.user._id;
    const today = todayFrom(req.body.today);

    const state = firstState(profile, await liftHistory(userId, today));
    const week = buildWeek({ profile, state, number: 1, startDate: today });
    const plan = await WorkoutPlan.create({ userId, startDate: today, profile });
    await WorkoutPlanWeek.create({ ...week, userId, planId: plan._id });
    // The old plan ends only when the new one is complete.
    await WorkoutPlan.updateMany({ userId, active: true, _id: { $ne: plan._id } }, { active: false });
    await saveWeight(userId, today, profile.weightKg);
    await saveBody(userId, bodyOf(profile), today);
    return res.status(201).json(await answer(plan));
  } catch (error) {
    return fail(res, error, 'Failed to make the workout plan');
  }
};

/** Other settings: for this week when nothing has been done yet, otherwise from the next one. */
export const updateSettings = async (req, res) => {
  try {
    const { profile, error } = readProfile(req.body?.profile);
    if (error) return res.status(400).json({ message: error });
    const plan = await activePlan(req.user._id);
    const week = plan && (await lastWeek(plan));
    if (!week) return res.status(404).json({ message: 'Workout plan not found' });
    const today = todayFrom(req.body.today);

    const state = adjustState(week.state, plan.profile, profile);
    const untouched = week.days.every((d) => d.status !== 'done');
    if (untouched) {
      const startDate = [week.startDate, today].sort().at(-1);
      week.set(buildWeek({ profile, state, number: week.number, startDate }));
    } else {
      week.set('state', state);
    }
    // An emptied target is only an answer when the goal asks for one.
    const cleared = !profile.targetWeightKg && ['lose_fat', 'build_muscle'].includes(profile.goal);
    await saveBody(plan.userId, { ...bodyOf(profile), ...(cleared ? { targetWeightKg: null } : {}) }, today);
    plan.set('profile', profile);
    await week.save();
    await plan.save();
    return res.json({ ...(await answer(plan)), from: untouched ? 'now' : 'next' });
  } catch (error) {
    return fail(res, error, 'Failed to save the workout plan');
  }
};

const count = (value, most) => {
  const n = Number(value);
  return Number.isFinite(n) ? Math.min(most, Math.max(0, n)) : 0;
};

// What was done of one exercise, checked.
const readResult = (line, given) => {
  if (!given?.done) return { done: false };
  if (line.kind !== 'strength') return { done: true, minutes: Math.round(count(given.minutes, 600)) || line.minutes };
  const reps = (Array.isArray(given.reps) ? given.reps : []).slice(0, 10).map((n) => Math.round(count(n, 600))).filter((n) => n > 0);
  return {
    done: reps.length > 0,
    reps,
    ...(line.weightKg ? { weightKg: Math.round(count(given.weightKg, 600) * 100) / 100 || line.weightKg } : {}),
    effort: ['easy', 'right', 'hard'].includes(given.effort) ? given.effort : 'right',
  };
};

const workoutFrom = (line, weightKg) => {
  const { met, target } = exerciseById(line.id);
  const { reps, minutes } = line.result;
  const inSets = line.kind === 'strength' && !line.timed;
  const average = inSets ? Math.round(reps.reduce((a, b) => a + b, 0) / reps.length) : 0;
  const amount = inSets
    ? { trackingType: 'sets_reps', sets: reps.length, reps: average, durationMinutes: Math.round((reps.length * (average * 4 + line.rest)) / 60) }
    : { trackingType: 'duration', sets: 0, reps: 0, durationMinutes: minutes ?? Math.max(1, Math.round(reps.reduce((sum, s) => sum + s + line.rest, 0) / 60)) };
  return {
    name: line.name, target, ...amount,
    weight: line.result.weightKg ?? 0,
    caloriesBurned: calculateWorkoutCalories({ met, target, weightKg, ...amount }),
  };
};

/** Marks a day as done, skipped or not done yet. A day that is done also shows in the workout log. */
export const saveDay = async (req, res) => {
  try {
    const { plan, week, day } = await openWeek(req, res);
    if (!week) return undefined;
    const { status, results = {} } = req.body ?? {};
    if (!['done', 'skipped', 'planned'].includes(status)) return res.status(400).json({ message: 'Status is required' });

    const today = todayFrom(req.body.today);
    const doneOn = isDate(req.body.doneOn) && req.body.doneOn >= week.startDate && req.body.doneOn <= today ? req.body.doneOn : today;
    const exercises = day.exercises.map(({ result, ...line }) =>
      status === 'done' ? { ...line, result: readResult(line, results?.[line.slot]) } : line
    );
    if (status === 'done' && !exercises.some((line) => line.result.done)) {
      return res.status(400).json({ message: 'At least one exercise is required' });
    }
    const { doneOn: before, ...kept } = day;
    const saved = { ...kept, status, exercises, ...(status === 'done' ? { doneOn } : {}) };
    week.set('days', week.days.map((d) => (d.date === day.date ? saved : d)));
    await week.save();

    const mark = { userId: req.user._id, planWeekId: week._id, planDate: day.date };
    await Workout.deleteMany(mark);
    if (status === 'done') {
      const done = exercises.filter((line) => line.result.done);
      await Workout.insertMany(done.map((line) => ({ ...workoutFrom(line, plan.profile.weightKg), ...mark, date: doneOn })));
    }
    await syncAutoHabits(req.user._id, ['workout'], [before, doneOn]);
    return res.json(await answer(plan));
  } catch (error) {
    return fail(res, error, 'Failed to save the workout day');
  }
};

/** Puts another exercise in the same place, this week and from now on. */
export const swapExercise = async (req, res) => {
  try {
    const { plan, week, day } = await openWeek(req, res);
    if (!week) return undefined;
    const { slot, toId } = req.body ?? {};
    const line = day.exercises.find((x) => x.slot === slot && x.kind === 'strength');
    const other = line && !day.exercises.some((x) => x.id === toId) && swapLine(plan.profile, week.state, line, toId);
    if (!other) return res.status(404).json({ message: 'Exercise not found' });
    if (day.status !== 'planned') return res.status(409).json({ message: 'This day is closed' });

    const exercises = day.exercises.map((x) => (x === line ? other : x));
    week.set('days', week.days.map((d) => (d === day ? { ...d, exercises, minutes: minutesOf(exercises) } : d)));
    week.set('state', { ...week.state, choices: { ...week.state.choices, [slot]: toId } });
    await week.save();
    return res.json(await answer(plan));
  } catch (error) {
    return fail(res, error, 'Failed to change the exercise');
  }
};

/** Looks back on the week and plans the next one. */
export const planNextWeek = async (req, res) => {
  try {
    const userId = req.user._id;
    const plan = await activePlan(userId);
    const week = plan && (await lastWeek(plan));
    if (!week) return res.status(404).json({ message: 'Workout plan not found' });
    const today = todayFrom(req.body?.today);
    const given = req.body?.checkIn ?? {};
    // A second press, or another device, must not skip a week.
    if (Number(req.body?.week) !== week.number) return res.json(await answer(plan));
    if (today < week.endDate && week.days.some((d) => d.status === 'planned')) {
      return res.status(400).json({ message: 'This week is not finished yet' });
    }

    const weightKg = count(given.weightKg, 300);
    if (weightKg >= 30) await saveWeight(userId, today, weightKg);
    const oneOf = (value) => (['low', 'ok', 'high'].includes(value) ? value : 'ok');
    const checkIn = {
      energy: oneOf(given.energy),
      soreness: oneOf(given.soreness),
      pain: PAIN_AREAS.filter((area) => Array.isArray(given.pain) && given.pain.includes(area)),
    };
    const [weights, extraCardio] = await Promise.all([weighIns(userId, today), cardioOutsidePlan(userId, week.startDate, week.endDate)]);
    const now = withBody(plan.profile, await readBody(userId));
    const { review, state, startDate } = reviewWeek({ profile: now, week, weights, extraCardio, checkIn, today });

    const profile = { ...now, weightKg: review.weightKg ?? now.weightKg };
    const next = buildWeek({ profile, state, number: week.number + 1, startDate });
    try {
      await WorkoutPlanWeek.create({ ...next, review, userId, planId: plan._id });
    } catch (error) {
      if (error.code !== 11000) throw error; // made by another device just now
    }
    plan.set('profile', profile);
    await plan.save();
    return res.status(201).json(await answer(plan));
  } catch (error) {
    return fail(res, error, 'Failed to plan the next week');
  }
};

/** Ends the plan. The workouts that were done stay in the log. */
export const endPlan = async (req, res) => {
  try {
    await WorkoutPlan.updateMany({ userId: req.user._id, active: true }, { active: false });
    res.json({ plan: null, weeks: [], history: [] });
  } catch (error) {
    fail(res, error, 'Failed to end the workout plan');
  }
};
