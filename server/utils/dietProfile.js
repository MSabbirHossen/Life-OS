// Reads the answers of the diet planner's form. Gives { profile } or { error }.
import { CUISINES, EATS, GOALS, LEAVE_OUT, PACES, PATTERNS, STYLES, WORK } from '../config/dietPlanData.js';
import { GOALS as TRAINING_GOALS } from '../config/workoutPlanData.js';
import { bmiOf } from './workoutPlanner.js';

const LOWEST_BMI = 18.5; // below this the WHO counts an adult as underweight
const SEVERE_BMI = 16; // severe thinness: food alone is not the answer

const listOf = (value, allowed) => [...new Set(Array.isArray(value) ? value : [])].filter((v) => allowed.includes(v));
const number = (value, low, high) => {
  const n = Number(value);
  return value !== null && value !== '' && Number.isFinite(n) && n >= low && n <= high ? n : null;
};
const oneOf = (value, allowed) => (allowed.includes(value) ? value : allowed[0]);

/** The style that suits the answers, for those who leave it to the app. */
export const pickStyle = ({ goal, trainDays, cuisine }) => {
  if (goal === 'build_muscle' || trainDays.length >= 3) return 'high_protein';
  return ['saudi', 'everyday'].includes(cuisine) ? 'mediterranean' : 'balanced';
};

export const readProfile = (body) => {
  const b = body && typeof body === 'object' ? body : {};
  // Asked first: whoever has a medical issue gets no plan at all, and an unanswered question is no "no".
  if (b.medical === true) return { error: 'A medical issue needs a doctor, not this diet plan' };
  const DAYS = [0, 1, 2, 3, 4, 5, 6];
  const profile = {
    goal: b.goal,
    pace: oneOf(b.pace, ['steady', ...PACES]),
    sex: b.sex,
    age: number(b.age, 1, 100),
    weightKg: number(b.weightKg, 30, 300),
    heightCm: number(b.heightCm, 120, 230),
    targetWeightKg: number(b.targetWeightKg, 30, 300),
    work: b.work,
    trainDays: listOf(b.trainDays, DAYS).sort(),
    cuisine: oneOf(b.cuisine, ['mixed', ...CUISINES]),
    eats: oneOf(b.eats, EATS),
    avoid: listOf(b.avoid, LEAVE_OUT),
    pattern: oneOf(b.pattern, PATTERNS),
    fastDays: listOf(b.fastDays, DAYS).sort(),
    ramadan: b.ramadan === true,
    autoStyle: !STYLES.includes(b.style) || b.autoStyle === true,
    // From the training: what it is for, and how long a workout takes.
    purpose: TRAINING_GOALS.includes(b.purpose) ? b.purpose : null,
    sessionMinutes: number(b.sessionMinutes, 10, 180),
    medical: false,
  };
  profile.style = profile.autoStyle ? pickStyle(profile) : b.style;

  const known = GOALS.includes(b.goal) && ['male', 'female'].includes(b.sex) && Object.hasOwn(WORK, b.work ?? '');
  if (!known || b.medical !== false || !profile.age || !profile.weightKg || !profile.heightCm) {
    return { error: 'Goal, body and health details are required' };
  }
  if (profile.age < 18) return { error: 'The diet planner is for adults' };

  const bmi = bmiOf(profile.weightKg, profile.heightCm);
  if (bmi < SEVERE_BMI) return { error: 'A very low weight needs a doctor' };
  if (profile.goal === 'maintain') profile.targetWeightKg = null;
  if (profile.goal === 'lose_fat') {
    if (profile.age >= 65) return { error: 'Losing weight from 65 needs a doctor' };
    const lowest = Math.min(profile.weightKg, profile.targetWeightKg ?? Infinity);
    if (bmiOf(lowest, profile.heightCm) < LOWEST_BMI) return { error: 'That weight is too low for this height' };
    if (profile.targetWeightKg && profile.targetWeightKg >= profile.weightKg) return { error: 'The target weight must be lower than the weight now' };
  }
  if (profile.goal === 'build_muscle' && profile.targetWeightKg && profile.targetWeightKg <= profile.weightKg) {
    return { error: 'The target weight must be higher than the weight now' };
  }
  return { profile };
};
