// The workouts and the meals as one plan: one set of answers, one check-in, weeks that start on the same day.
import { DietPlan } from '../models/DietPlan.js';
import { WorkoutPlan } from '../models/WorkoutPlan.js';
import * as meals from './dietPlanController.js';
import * as workouts from './workoutPlanController.js';
import { answersOf, fromTraining, readAnswers } from '../utils/planAnswers.js';
import { todayFrom } from '../utils/planDates.js';
import { addDays } from '../utils/workoutPlanner.js';

const fail = (res, error, message) => {
  console.error('[Plan]:', error);
  res.status(500).json({ message });
};

const latest = (...dates) => dates.sort().at(-1);
// The active plan, otherwise the one that ended last: its answers fill in the form.
const newest = (Model, userId) => Model.findOne({ userId }).sort({ active: -1, createdAt: -1 });

const answer = async (userId) => {
  const [workout, diet] = await Promise.all([newest(WorkoutPlan, userId), newest(DietPlan, userId)]);
  const [workoutPart, dietPart] = await Promise.all([
    workouts.answer(workout?.active ? workout : null),
    meals.answer(diet?.active ? diet : null, userId),
  ]);
  return { workout: workoutPart, diet: dietPart, answers: answersOf(workout, diet) };
};

const current = async (userId) => {
  const [workout, diet] = await Promise.all([workouts.currentWorkouts(userId), meals.currentMeals(userId)]);
  return { workout, diet };
};

/** A first week for anyone, without an account. Nothing is saved. */
export const previewPlan = (req, res) => {
  const { workout, diet, error } = readAnswers(req.body?.answers);
  if (error) return res.status(400).json({ message: error });
  const today = todayFrom(req.body.today);
  const workoutPart = workouts.previewWorkouts(workout, today);
  const dietPart = diet ? meals.previewMeals(diet, today) : { plan: null, weeks: [], history: [] };
  if (diet) Object.assign(workoutPart.plan, { fed: true, protein: dietPart.weeks[0].protein, weeksLeft: dietPart.plan.weeksLeft });
  return res.json({
    workout: workoutPart, diet: dietPart,
    answers: answersOf({ active: true, profile: workout }, diet && { active: true, profile: diet }),
  });
};

export const getPlan = async (req, res) => {
  try {
    res.json(await answer(req.user._id));
  } catch (error) {
    fail(res, error, 'Failed to load the plan');
  }
};

export const createPlan = async (req, res) => {
  try {
    const { workout, diet, error } = readAnswers(req.body?.answers);
    if (error) return res.status(400).json({ message: error });
    const userId = req.user._id;
    const today = todayFrom(req.body.today);
    await workouts.startWorkouts(userId, workout, today);
    if (diet) await meals.startMeals(userId, diet, today);
    else await meals.stopMeals(userId);
    return res.status(201).json(await answer(userId));
  } catch (error) {
    return fail(res, error, 'Failed to make the plan');
  }
};

/**
 * Other answers: for this week when nothing of it has been done or eaten yet, otherwise from the next one.
 * Meals that are new to the plan start today, and the workouts start a new week with them.
 */
export const changePlan = async (req, res) => {
  try {
    const { workout, diet, error } = readAnswers(req.body?.answers);
    if (error) return res.status(400).json({ message: error });
    const userId = req.user._id;
    const today = todayFrom(req.body.today);
    const now = await current(userId);
    if (!now.workout) return res.status(404).json({ message: 'Workout plan not found' });
    const { week } = now.workout;
    const startDate = latest(week.startDate, today);
    const untouched = workouts.isUntouched(week);
    let from;

    if (diet && now.diet) {
      from = untouched && (await meals.isUntouched(now.diet.week)) ? latest(startDate, now.diet.week.startDate) : null;
      await workouts.changeWorkouts(now.workout, workout, today, from);
      await meals.changeMeals(now.diet, diet, today, from);
    } else if (diet) {
      from = startDate;
      if (untouched || week.startDate >= today) await workouts.changeWorkouts(now.workout, workout, today, untouched ? from : null);
      else await workouts.restartWorkouts(now.workout, workout, today);
      await meals.startMeals(userId, diet, today, from);
    } else {
      from = untouched ? startDate : null;
      await meals.stopMeals(userId);
      await workouts.changeWorkouts(now.workout, workout, today, from);
    }
    return res.json({ ...(await answer(userId)), from: from ? 'now' : 'next', stopped: Boolean(now.diet) && req.body.answers.medical === true });
  } catch (error) {
    return fail(res, error, 'Failed to save the plan');
  }
};

/** One look back for both, and both next weeks. Only what is over moves on. */
export const planNextWeek = async (req, res) => {
  try {
    const userId = req.user._id;
    const today = todayFrom(req.body?.today);
    const given = req.body?.checkIn ?? {};
    const now = await current(userId);
    if (!now.workout && !now.diet) return res.status(404).json({ message: 'Workout plan not found' });

    // A new illness, medicine or pregnancy ends the meals at once, and the workouts get gentler.
    const ill = given.medical === true;
    const stopped = ill && Boolean(now.diet);
    if (stopped) {
      await meals.stopMeals(userId);
      now.diet = null;
    } else if (now.diet && given.medical !== false) {
      return res.status(400).json({ message: 'Goal, body and health details are required' });
    }
    const change = ill ? { healthCondition: true, medical: true } : {};

    // A second press, or another device, must not skip a week.
    const seen = (part, number) => !part || Number(number) !== part.week.number;
    const isOver = {
      // With meals, the workouts wait for the last day too, so that both weeks end together.
      workout: now.workout && (now.diet ? today >= now.workout.week.endDate : workouts.isWeekOver(now.workout.week, today)),
      diet: now.diet && today >= now.diet.week.endDate,
    };
    const due = {
      workout: !seen(now.workout, req.body?.weeks?.workout) && isOver.workout,
      diet: !seen(now.diet, req.body?.weeks?.diet) && isOver.diet,
    };
    if (!due.workout && !due.diet) {
      if (stopped && now.workout) await now.workout.plan.set('profile', { ...now.workout.plan.profile, ...change }).save();
      const early = (now.workout && !seen(now.workout, req.body?.weeks?.workout)) || (now.diet && !seen(now.diet, req.body?.weeks?.diet));
      if (early && !stopped) return res.status(400).json({ message: 'This week is not finished yet' });
      return res.json({ ...(await answer(userId)), stopped });
    }

    const startDate = latest(today, ...['workout', 'diet'].filter((k) => due[k]).map((k) => addDays(now[k].week.endDate, 1)));
    if (due.workout) await workouts.nextWorkouts(now.workout, given, today, { startDate, fed: Boolean(now.diet), change });
    if (due.diet) {
      await meals.nextMeals(now.diet, given, today, { startDate, training: now.workout ? fromTraining(now.workout.plan.profile) : undefined });
    }
    return res.status(201).json({ ...(await answer(userId)), stopped });
  } catch (error) {
    return fail(res, error, 'Failed to plan the next week');
  }
};

/** Ends both. What was trained and eaten stays in the logs. */
export const endPlan = async (req, res) => {
  try {
    const userId = req.user._id;
    await WorkoutPlan.updateMany({ userId, active: true }, { active: false });
    await meals.stopMeals(userId);
    res.json(await answer(userId));
  } catch (error) {
    fail(res, error, 'Failed to end the plan');
  }
};
