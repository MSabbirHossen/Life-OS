// Reads the answers of the planner's form. Gives { profile } or { error }.
import { CARDIO_CHOICES, EXTRAS, FOCUS, GOALS, LEVELS, MINUTES, PAIN_AREAS, PLACES } from '../config/workoutPlanData.js';
import { bmiOf } from './workoutPlanner.js';

const LOWEST_BMI = 18.5; // below this the WHO counts an adult as underweight

const listOf = (value, allowed, most = allowed.length) =>
  [...new Set(Array.isArray(value) ? value : [])].filter((v) => allowed.includes(v)).slice(0, most);
const number = (value, low, high) => {
  const n = Number(value);
  return value !== null && value !== '' && Number.isFinite(n) && n >= low && n <= high ? n : null;
};

export const readProfile = (body) => {
  const b = body && typeof body === 'object' ? body : {};
  const profile = {
    goal: b.goal,
    experience: b.experience,
    sex: b.sex,
    place: b.place,
    cardio: CARDIO_CHOICES.includes(b.cardio) ? b.cardio : 'walking',
    age: number(b.age, 0, 100),
    weightKg: number(b.weightKg, 30, 300),
    heightCm: number(b.heightCm, 120, 230),
    targetWeightKg: number(b.targetWeightKg, 30, 300),
    minutes: MINUTES.includes(Number(b.minutes)) ? Number(b.minutes) : null,
    days: listOf(b.days, [0, 1, 2, 3, 4, 5, 6]).sort(),
    extras: listOf(b.extras, EXTRAS),
    focus: listOf(b.focus, FOCUS, 2),
    avoid: listOf(b.avoid, PAIN_AREAS),
    healthCondition: b.healthCondition === true,
    // The answer to the wider question of the shared form; older plans were not asked it.
    ...(typeof b.medical === 'boolean' ? { medical: b.medical } : {}),
  };
  const known = GOALS.includes(b.goal) && Object.hasOwn(LEVELS, b.experience ?? '') && ['male', 'female'].includes(b.sex) && PLACES.includes(b.place);
  if (!known || !profile.age || !profile.weightKg || !profile.heightCm || !profile.minutes) {
    return { error: 'Goal, body and training details are required' };
  }
  if (profile.age < 16) return { error: 'The planner is for people aged 16 and over' };
  if (profile.days.length < 2 || profile.days.length > 6) return { error: 'Choose between 2 and 6 training days' };

  // A target only has a meaning for a goal that changes the body weight.
  if (!['lose_fat', 'build_muscle'].includes(profile.goal)) profile.targetWeightKg = null;
  if (profile.goal === 'lose_fat') {
    if (profile.age < 18) return { error: 'Losing weight under 18 needs a doctor' };
    const lowest = Math.min(profile.weightKg, profile.targetWeightKg ?? Infinity);
    if (bmiOf(lowest, profile.heightCm) < LOWEST_BMI) return { error: 'That weight is too low for this height' };
    if (profile.targetWeightKg && profile.targetWeightKg >= profile.weightKg) return { error: 'The target weight must be lower than the weight now' };
  }
  if (profile.goal === 'build_muscle' && profile.targetWeightKg && profile.targetWeightKg <= profile.weightKg) {
    return { error: 'The target weight must be higher than the weight now' };
  }
  return { profile };
};
