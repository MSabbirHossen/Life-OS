// How calories burned are worked out. The page does the same sum in client/src/utils/workoutCalories.js;
// testExercises.js checks that both give the same answer.

/** Exercises the page offers before anything is typed. */
export const QUICK_EXERCISES = [
  'barbell-bench-press',
  'barbell-back-squat',
  'deadlift-conventional',
  'push-ups',
  'walking',
  'outdoor-running-6-mph-10-km-h',
  'jump-rope-skipping',
  'stationary-cycling-moderate',
  'football-soccer',
  'yoga-vinyasa-flow',
];

// For exercises that are not in the database, a general activity of the same kind
// from the 2024 Compendium of Physical Activities (code 02054, 02000, 15050, 02101).
const USUAL_MET = { Muscle: 3.5, Cardio: 7.3, Sports: 6, Flexibility: 2.3 };

// The MET values for lifting cover the rests too, so the time is reps at a calm pace plus a usual rest after each set.
const SECONDS_PER_REP = 4;
const REST_SECONDS = 90;

export const setsMinutes = (sets, reps) => (sets * (reps * SECONDS_PER_REP + REST_SECONDS)) / 60;

/** Calories = MET × body weight in kg × hours. */
export const calculateWorkoutCalories = ({ met, target, trackingType, weightKg, durationMinutes, sets, reps }) => {
  const minutes = trackingType === 'sets_reps' ? setsMinutes(Number(sets) || 0, Number(reps) || 0) : Number(durationMinutes) || 0;
  const value = Number(met) || USUAL_MET[target] || USUAL_MET.Muscle;
  return Math.round((value * (Number(weightKg) || 70) * minutes) / 60);
};
