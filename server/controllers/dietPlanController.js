import mongoose from 'mongoose';
import { DietPlan, DietPlanWeek } from '../models/DietPlan.js';
import { Meal } from '../models/Meal.js';
import { Workout } from '../models/Workout.js';
import { BodyMetric } from '../models/BodyMetric.js';
import { User } from '../models/User.js';
import { foodById } from '../utils/foodLibrary.js';
import { readProfile } from '../utils/dietProfile.js';
import { readBody, saveBody, withBody } from '../utils/bodyProfile.js';
import { todayFrom } from '../utils/planDates.js';
import { addDays } from '../utils/workoutPlanner.js';
import { adjustState, alternatives, buildWeek, firstState, reviewWeek, swapFood, weeksLeft } from '../utils/dietPlanner.js';

const fail = (res, error, message) => {
  console.error('[Diet plan]:', error);
  res.status(500).json({ message });
};

const NOTHING = { plan: null, weeks: [], history: [] };

// ---------------------------------------------------------------- answers

const withPhotos = (days, profile, canSwap) =>
  days.map((day) => ({
    ...day,
    meals: day.meals.map((meal) => ({
      ...meal,
      lines: meal.lines.map((line) => ({
        ...line,
        photo: foodById(line.id)?.photo,
        swaps: canSwap ? alternatives(profile, day, line).slice(0, 8).map(({ id, name, unit, amount, kcal }) => ({ id, name, unit, amount, kcal, photo: foodById(id).photo })) : [],
      })),
    })),
  }));

// What the meal log says about each day: { date: { kcal, protein, slots } }.
const eatenByDay = async (userId, from, to) => {
  const meals = await Meal.find({ userId, date: { $gte: from, $lte: to } })
    .select('date totalCalories totalProtein totalCarbs totalFat planWeekId planSlot').lean();
  const days = new Map();
  for (const m of meals) {
    const day = days.get(m.date) ?? { date: m.date, kcal: 0, protein: 0, carbs: 0, fat: 0, slots: [] };
    day.kcal += m.totalCalories || 0;
    day.protein += m.totalProtein || 0;
    day.carbs += m.totalCarbs || 0;
    day.fat += m.totalFat || 0;
    if (m.planSlot) day.slots.push(`${m.planWeekId}:${m.planSlot}`);
    days.set(m.date, day);
  }
  return days;
};

const weekFor = (week, profile, open, eaten) => {
  const { state, ...rest } = week.toObject();
  const days = withPhotos(week.days, profile, open).map((day) => {
    const did = eaten.get(day.date);
    return {
      ...day,
      eaten: did ? { kcal: Math.round(did.kcal), protein: Math.round(did.protein), carbs: Math.round(did.carbs), fat: Math.round(did.fat) } : null,
      meals: day.meals.map((m) => ({ ...m, eaten: Boolean(did?.slots.includes(`${week._id}:${m.slot}`)) })),
    };
  });
  return { ...rest, days };
};

export const answer = async (plan, userId) => {
  if (!plan) return NOTHING;
  const mine = { planId: plan._id, userId };
  const [history, recent, body] = await Promise.all([
    DietPlanWeek.find(mine).select('number startDate endDate energy review').sort({ number: 1 }).lean(),
    DietPlanWeek.find(mine).sort({ number: -1 }).limit(4),
    readBody(userId),
  ]);
  const weeks = recent.reverse();
  const profile = withBody(plan.profile, body);
  const eaten = await eatenByDay(userId, weeks[0].startDate, weeks.at(-1).endDate);
  return {
    plan: { _id: plan._id, startDate: plan.startDate, profile, weeksLeft: weeksLeft(profile, weeks.at(-1).energy) },
    weeks: weeks.map((week, i) => weekFor(week, profile, i === weeks.length - 1, eaten)),
    history,
  };
};

const activePlan = (userId) => DietPlan.findOne({ userId, active: true }).sort({ createdAt: -1 });
const lastWeek = (plan) => DietPlanWeek.findOne({ planId: plan._id, userId: plan.userId }).sort({ number: -1 });

/** The plan in use with its newest week, or null. */
export const currentMeals = async (userId) => {
  const plan = await activePlan(userId);
  const week = plan && (await lastWeek(plan));
  return week ? { plan, week } : null;
};

// The week that was asked for, if it may still be changed. Answers the request otherwise.
const openWeek = async (req, res) => {
  const plan = await activePlan(req.user._id);
  const week = plan && mongoose.isValidObjectId(req.params.id) ? await lastWeek(plan) : null;
  if (!week) {
    res.status(404).json({ message: 'Diet plan not found' });
    return {};
  }
  if (String(week._id) !== req.params.id) {
    res.status(409).json({ message: 'This week is closed' });
    return {};
  }
  const day = week.days.find((d) => d.date === req.params.date);
  if (!day) {
    res.status(404).json({ message: 'Diet day not found' });
    return {};
  }
  return { plan, week, day };
};

// ---------------------------------------------------------------- the rest of the app

const bodyOf = ({ sex, age, heightCm, weightKg, targetWeightKg }) => ({ sex, age, heightCm, weightKg, ...(targetWeightKg ? { targetWeightKg } : {}) });

// The Food page, the dashboard and the plan show one calorie goal.
const setFoodGoal = (userId, kcal) => User.updateOne({ _id: userId }, { $set: { dailyCalorieGoal: kcal } });

const workoutDays = async (userId, from, to) => {
  const workouts = await Workout.find({ userId, date: { $gte: from, $lte: to } }).select('date caloriesBurned').lean();
  return workouts.map((w) => ({ date: w.date, kcal: w.caloriesBurned || 0 }));
};

/** What a day with a workout burned on average in the last four weeks, or null. */
const usualBurn = async (userId, today) => {
  const workouts = await workoutDays(userId, addDays(today, -28), today);
  const days = new Set(workouts.map((w) => w.date)).size;
  return days ? workouts.reduce((sum, w) => sum + w.kcal, 0) / days : null;
};

// ---------------------------------------------------------------- requests

/** A first week for anyone, without an account. Nothing is saved. */
export const previewMeals = (profile, startDate) => {
  const { state, ...week } = buildWeek({ profile, state: firstState(profile), number: 1, startDate });
  return {
    plan: { profile, weeksLeft: weeksLeft(profile, week.energy) },
    weeks: [{ ...week, _id: 'guest', review: null, days: withPhotos(week.days, profile, false).map((d) => ({ ...d, eaten: null })) }],
    history: [],
  };
};

/** Makes the plan with its first week and ends the one before it. */
export const startMeals = async (userId, profile, today, startDate = today) => {
  const before = await activePlan(userId);
  const state = firstState(profile, await usualBurn(userId, today));
  const week = buildWeek({ profile, state, number: 1, startDate });
  const goalBefore = before ? before.goalBefore : (await User.findById(userId).select('dailyCalorieGoal').lean())?.dailyCalorieGoal;
  const plan = await DietPlan.create({ userId, startDate, profile, goalBefore });
  await DietPlanWeek.create({ ...week, userId, planId: plan._id });
  // The old plan ends only when the new one is complete.
  await DietPlan.updateMany({ userId, active: true, _id: { $ne: plan._id } }, { active: false });
  await saveBody(userId, bodyOf(profile), today);
  await setFoodGoal(userId, week.energy.kcal);
  return plan;
};

/** Ends the plan. The meals that were eaten stay in the log. */
export const stopMeals = async (userId) => {
  const plan = await activePlan(userId);
  if (!plan) return;
  const week = await lastWeek(plan);
  await DietPlan.updateMany({ userId, active: true }, { active: false });
  // The goal from before comes back, unless the user has chosen another one since.
  if (plan.goalBefore && week) {
    await User.updateOne({ _id: userId, dailyCalorieGoal: week.energy.kcal }, { $set: { dailyCalorieGoal: plan.goalBefore } });
  }
};

export const isUntouched = async (week) => !(await Meal.exists({ userId: week.userId, planWeekId: week._id }));

/** Saves other settings. With `startDate` the week is made again from that day, otherwise they wait for the next one. */
export const changeMeals = async ({ plan, week }, profile, today, startDate) => {
  const state = adjustState(week.state, plan.profile, profile);
  if (startDate) week.set(buildWeek({ profile, state, number: week.number, startDate }));
  else week.set('state', state);
  // An emptied target is only an answer when the goal asks for one.
  const cleared = !profile.targetWeightKg && profile.goal !== 'maintain';
  await saveBody(plan.userId, { ...bodyOf(profile), ...(cleared ? { targetWeightKg: null } : {}) }, today);
  plan.set('profile', profile);
  await week.save();
  await plan.save();
  if (startDate) await setFoodGoal(plan.userId, week.energy.kcal);
};

/** Writes a planned meal in the meal log, or takes it out again. */
export const eatMeal = async (req, res) => {
  try {
    const { plan, week, day } = await openWeek(req, res);
    if (!week) return undefined;
    const meal = day.meals.find((m) => m.slot === req.params.slot);
    if (!meal) return res.status(404).json({ message: 'Meal not found' });
    if (day.date > todayFrom(req.body?.today)) return res.status(400).json({ message: 'This meal is still to come' });

    const mark = { userId: req.user._id, planWeekId: week._id, date: day.date, planSlot: meal.slot };
    if (req.body?.eaten) {
      const total = (field) => Math.round(meal.lines.reduce((sum, l) => sum + l[field], 0) * 10) / 10;
      const items = meal.lines.map((l) => ({
        name: l.name, quantity: l.amount, unit: l.unit, calories: l.kcal, protein: l.protein, carbs: l.carbs, fat: l.fat,
      }));
      // A second press changes nothing, also when the meal was edited on the Food page.
      await Meal.updateOne(mark, {
        $setOnInsert: {
          mealType: meal.type, items,
          totalCalories: Math.round(total('kcal')), totalProtein: total('protein'), totalCarbs: total('carbs'), totalFat: total('fat'),
        },
      }, { upsert: true });
    } else {
      await Meal.deleteMany(mark);
    }
    return res.json(await answer(plan, req.user._id));
  } catch (error) {
    return fail(res, error, 'Failed to save the meal');
  }
};

/** Puts another food in the same place. The one that was taken out stays away in the coming weeks. */
export const swapLine = async (req, res) => {
  try {
    const { plan, week, day } = await openWeek(req, res);
    if (!week) return undefined;
    const { slot, toId } = req.body ?? {};
    const profile = withBody(plan.profile, await readBody(req.user._id));
    const swapped = swapFood(profile, day, slot, toId);
    if (!swapped) return res.status(404).json({ message: 'Food not found' });
    const [mealSlot] = String(slot).split(':');
    if (await Meal.exists({ userId: req.user._id, planWeekId: week._id, date: day.date, planSlot: mealSlot })) {
      return res.status(409).json({ message: 'This day is closed' });
    }
    week.set('days', week.days.map((d) => (d.date === day.date ? swapped.day : d)));
    const out = new Set(week.state.out);
    out.add(swapped.from);
    out.delete(toId);
    week.set('state', { ...week.state, out: [...out] });
    await week.save();
    return res.json(await answer(plan, req.user._id));
  } catch (error) {
    return fail(res, error, 'Failed to change the food');
  }
};

/** Looks back on the week and plans the next one. `training` is what the workout plan says now. */
export const nextMeals = async ({ plan, week }, given, today, { startDate, training } = {}) => {
  const { userId } = plan;
  const weightKg = Number(given.weightKg);
  if (weightKg >= 30 && weightKg <= 300) await BodyMetric.updateOne({ userId, date: today }, { $set: { weightKg } }, { upsert: true });
  const oneOf = (value, allowed) => (allowed.includes(value) ? value : 'ok');
  const checkIn = {
    hunger: oneOf(given.hunger, ['low', 'high']),
    energy: oneOf(given.energy, ['low', 'high']),
    follow: oneOf(given.follow, ['easy', 'hard']),
  };
  const [eaten, workouts, metrics, body] = await Promise.all([
    eatenByDay(userId, plan.startDate, today),
    workoutDays(userId, week.startDate, week.endDate),
    BodyMetric.find({ userId, weightKg: { $gt: 0 }, date: { $gte: addDays(plan.startDate, -3), $lte: today } }).lean(),
    readBody(userId),
  ]);
  const now = withBody(plan.profile, body);
  const { review, state, startDate: from } = reviewWeek({
    profile: now, week, eaten: [...eaten.values()], workouts, weights: metrics.map((m) => ({ date: m.date, kg: m.weightKg })), checkIn, today,
  });

  // The goal and the training days follow the workouts. An app that is not updated yet changes only those.
  const wanted = { ...now, weightKg: review.weightKg ?? now.weightKg, ...training };
  const profile = wanted.goal === now.goal ? wanted : readProfile(wanted).profile ?? { ...wanted, goal: now.goal, purpose: now.purpose };
  const next = buildWeek({ profile, state: profile.goal === now.goal ? state : adjustState(state, now, profile), number: week.number + 1, startDate: startDate ?? from });
  review.kcalNext = next.energy.kcal;
  review.change = next.energy.kcal - week.energy.kcal;
  try {
    await DietPlanWeek.create({ ...next, review, userId, planId: plan._id });
  } catch (error) {
    if (error.code !== 11000) throw error; // made by another device just now
  }
  plan.set('profile', profile);
  await plan.save();
  await setFoodGoal(userId, next.energy.kcal);
};
