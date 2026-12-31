// One set of answers for the workout plan and the meal plan, so both work for the same goal.
import { readProfile as readDiet } from './dietProfile.js';
import { readProfile as readWorkout } from './workoutProfile.js';

/** What the food should do for each goal of the training. */
export const FOOD_GOAL = { lose_fat: 'lose_fat', build_muscle: 'build_muscle', recomp: 'maintain', strength: 'maintain', fitness: 'maintain' };

/** What the meal plan takes over from the training. */
export const fromTraining = ({ goal, days, minutes }) => ({ goal: FOOD_GOAL[goal], purpose: goal, trainDays: days, sessionMinutes: minutes });

/**
 * Checks the answers of the form. Gives { workout, diet } or { error }.
 * `diet` is null for whoever wants no meals or has a medical issue; the workouts are gentler then.
 */
export const readAnswers = (body) => {
  const a = body && typeof body === 'object' ? body : {};
  // An unanswered question about health is no "no".
  if (typeof a.medical !== 'boolean') return { error: 'Goal, body and health details are required' };
  const { profile: workout, error } = readWorkout({ ...a, healthCondition: a.medical });
  if (error) return { error };
  if (a.meals !== true || a.medical) return { workout, diet: null };
  const food = readDiet({ ...a, ...fromTraining(workout), avoid: a.leaveOut });
  return food.error ? { error: food.error } : { workout, diet: food.profile };
};

/** The answers as the form shows them, from the newest plans, also from ones that have ended. */
export const answersOf = (workout, diet) => {
  if (!workout && !diet) return null;
  const w = workout?.profile;
  const d = diet?.profile;
  // Health may have changed since a plan ended, and an old plan was asked less.
  const medical = diet?.active ? false : workout?.active ? (w.healthCondition || (w.medical ?? null)) : null;
  return {
    ...d,
    ...(d ? { days: d.trainDays, goal: d.purpose ?? (d.goal === 'maintain' ? 'fitness' : d.goal) } : {}),
    ...w,
    avoid: w?.avoid ?? [],
    leaveOut: d?.avoid ?? [],
    medical,
    meals: diet?.active || !workout?.active,
  };
};
