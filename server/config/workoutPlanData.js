// What the workout planner chooses from. The exercises themselves are in
// exerciseDatabase.js; the reasons behind the numbers are in docs/workout-planner.md.

const NEW = 0;
const SOME = 1;
const LONG = 2;
export const LEVELS = { new: NEW, some: SOME, experienced: LONG };

export const GOALS = ['lose_fat', 'build_muscle', 'recomp', 'strength', 'fitness'];
export const PLACES = ['home', 'dumbbells', 'gym'];
export const EXTRAS = ['bench', 'pull-up bar', 'band'];
export const FOCUS = ['chest', 'back', 'shoulders', 'arms', 'legs', 'glutes', 'abs'];
export const PAIN_AREAS = ['knees', 'lower back', 'shoulders', 'wrists'];
export const CARDIO_CHOICES = ['walking', 'running', 'cycling', 'swimming', 'indoor'];
export const MINUTES = [20, 30, 45, 60, 75];

const DUMBBELL_KIT = ['none', 'dumbbells'];
const GYM_KIT = [
  'none', 'dumbbells', 'barbell', 'smith', 'cable', 'machine', 'bench', 'pull-up bar', 'dip bars', 'trap bar',
  't-bar', 'ez bar', 'roman chair', 'box', 'ab wheel', 'kettlebell',
];
export const kitFor = ({ place, extras = [] }) =>
  new Set(place === 'gym' ? [...GYM_KIT, ...extras] : [...(place === 'dumbbells' ? DUMBBELL_KIT : ['none']), ...extras]);

// Exercises that train the same movement, the preferred ones first:
// [id, from which level, what it can hurt, what it needs besides its equipment]
const P = {
  squat: [
    ['barbell-back-squat', SOME, ['knees', 'lower back']],
    ['front-squat', LONG, ['knees', 'wrists']],
    ['leg-press', NEW, ['knees']],
    ['hack-squat', SOME, ['knees']],
    ['goblet-squat', NEW, ['knees']],
    ['dumbbell-squat', NEW, ['knees']],
    ['pistol-squat', LONG, ['knees']],
    ['bodyweight-squat', NEW, ['knees']],
    ['jump-squat', SOME, ['knees']],
  ],
  hinge: [
    ['romanian-deadlift-rdl', SOME, ['lower back']],
    ['deadlift-conventional', SOME, ['lower back']],
    ['trap-bar-deadlift', SOME, ['lower back', 'knees']],
    ['dumbbell-deadlift', NEW, ['lower back']],
    ['single-leg-dumbbell-deadlift', SOME, ['lower back']],
    ['lying-hamstring-leg-curl', NEW, []],
    ['single-leg-glute-bridge', SOME, []],
    ['glute-bridge', NEW, []],
  ],
  lunge: [
    ['bulgarian-split-squat', SOME, ['knees']],
    ['walking-dumbbell-lunges', NEW, ['knees']],
    ['step-ups', NEW, ['knees']],
    ['bodyweight-lunges', NEW, ['knees']],
  ],
  pushAcross: [
    ['barbell-bench-press', SOME, ['shoulders', 'wrists']],
    ['dumbbell-bench-press', NEW, ['shoulders'], 'bench'],
    ['machine-chest-press', NEW, []],
    ['decline-push-ups', LONG, ['shoulders', 'wrists']],
    ['push-ups', SOME, ['wrists', 'shoulders']],
    ['incline-push-ups', NEW, ['wrists']],
    ['knee-push-ups', NEW, ['wrists']],
    ['wall-push-ups', NEW, []],
  ],
  pushUp: [
    ['overhead-barbell-shoulder-press-ohp', SOME, ['shoulders', 'lower back']],
    ['seated-dumbbell-shoulder-press', NEW, ['shoulders']],
    ['machine-shoulder-press', NEW, ['shoulders']],
    ['arnold-press', SOME, ['shoulders']],
    ['pike-push-ups', SOME, ['shoulders', 'wrists']],
  ],
  pullAcross: [
    ['barbell-bent-over-row', SOME, ['lower back']],
    ['seated-cable-row', NEW, []],
    ['single-arm-dumbbell-row', NEW, []],
    ['machine-row', NEW, []],
    ['t-bar-row', SOME, ['lower back']],
    ['resistance-band-row', NEW, []],
  ],
  lowerBack: [['superman', NEW, ['lower back']]],
  pullDown: [
    ['pull-ups', LONG, ['shoulders']],
    ['lat-pulldown', NEW, []],
    ['close-grip-lat-pulldown', NEW, []],
    ['chin-ups', SOME, ['shoulders']],
    ['assisted-pull-ups', NEW, ['shoulders']],
  ],
  chest: [
    ['incline-dumbbell-press', NEW, ['shoulders'], 'bench'],
    ['pec-deck-machine', NEW, ['shoulders']],
    ['cable-crossover', SOME, ['shoulders']],
    ['dumbbell-flyes', SOME, ['shoulders'], 'bench'],
    ['wide-push-ups', SOME, ['shoulders', 'wrists']],
    ['knee-push-ups', NEW, ['wrists']],
  ],
  sideShoulder: [
    ['dumbbell-lateral-raises', NEW, ['shoulders']],
    ['cable-lateral-raise', NEW, ['shoulders']],
  ],
  rearShoulder: [
    ['face-pulls', NEW, []],
    ['reverse-pec-deck', NEW, []],
    ['rear-delt-flyes', NEW, ['shoulders']],
    ['resistance-band-pull-apart', NEW, []],
  ],
  biceps: [
    ['dumbbell-bicep-curl', NEW, []],
    ['dumbbell-hammer-curl', NEW, []],
    ['cable-bicep-curl', NEW, ['wrists']],
    ['barbell-bicep-curl', SOME, ['wrists']],
  ],
  triceps: [
    ['triceps-cable-rope-pushdown', NEW, []],
    ['overhead-triceps-extension', NEW, ['shoulders']],
    ['triceps-kickback', NEW, []],
    ['bench-dips', SOME, ['shoulders', 'wrists']],
    ['diamond-push-ups', SOME, ['shoulders', 'wrists']],
  ],
  quads: [['leg-extension', NEW, ['knees']], ['wall-sit', NEW, ['knees']]],
  hamstrings: [
    ['seated-leg-curl', NEW, []],
    ['lying-hamstring-leg-curl', NEW, []],
    ['single-leg-glute-bridge', SOME, []],
    ['glute-bridge', NEW, []],
  ],
  glutes: [
    ['hip-thrust-barbell', SOME, []],
    ['cable-glute-kickback', NEW, []],
    ['hip-abduction-machine', NEW, []],
    ['single-leg-glute-bridge', SOME, []],
    ['glute-bridge', NEW, []],
    ['glute-kickbacks', NEW, ['wrists']],
    ['side-lying-leg-raise', NEW, []],
  ],
  calves: [
    ['standing-calf-raises', NEW, []],
    ['seated-calf-raises', NEW, []],
    ['bodyweight-calf-raises', NEW, []],
  ],
  core: [
    ['cable-crunch', SOME, ['lower back']],
    ['plank-timed', NEW, ['shoulders', 'wrists']],
    ['dead-bug', NEW, []],
    ['reverse-crunch', NEW, []],
    ['side-plank', SOME, ['shoulders', 'wrists']],
    ['hanging-knee-raises', SOME, ['shoulders']],
    ['lying-leg-raises', SOME, ['lower back']],
    ['bicycle-crunches', NEW, ['lower back']],
  ],
};
export const MOVES = Object.fromEntries(
  Object.entries(P).map(([move, list]) => [move, list.map(([id, level, hurts, needs]) => ({ id, level, hurts, needs }))])
);

// The lifts a strength plan is built on come first there.
export const MAIN_LIFTS = {
  squat: 'barbell-back-squat',
  hinge: 'deadlift-conventional',
  pushAcross: 'barbell-bench-press',
  pushUp: 'overhead-barbell-shoulder-press-ohp',
};

// Tried when nothing in the list is possible.
export const INSTEAD = { squat: ['glutes', 'hamstrings'], lunge: ['glutes'], hinge: ['glutes'], pushUp: ['sideShoulder', 'pushAcross'], pullDown: ['pullAcross', 'lowerBack'], pullAcross: ['lowerBack'] };

export const BIG_MOVES = new Set(['squat', 'hinge', 'lunge', 'pushAcross', 'pushUp', 'pullAcross', 'pullDown']);
export const LOWER_MOVES = new Set(['squat', 'hinge', 'lunge', 'quads', 'hamstrings', 'glutes', 'calves']);

// Exercises without weights get harder by moving on to the next one.
export const LADDERS = [
  ['wall-push-ups', 'incline-push-ups', 'knee-push-ups', 'push-ups', 'decline-push-ups'],
  ['bodyweight-squat', 'jump-squat', 'pistol-squat'],
  ['glute-bridge', 'single-leg-glute-bridge'],
  ['assisted-pull-ups', 'chin-ups', 'pull-ups'],
  ['dead-bug', 'reverse-crunch', 'lying-leg-raises'],
];

// Each day's movements, the most important first: short days stop early.
export const DAY_TYPES = {
  fullA: ['squat', 'pushAcross', 'pullAcross', 'hinge', 'sideShoulder', 'core', 'biceps', 'triceps', 'calves'],
  fullB: ['hinge', 'pullDown', 'pushUp', 'lunge', 'chest', 'core', 'triceps', 'biceps', 'calves'],
  fullC: ['squat', 'pushAcross', 'pullDown', 'glutes', 'rearShoulder', 'core', 'triceps', 'biceps', 'hamstrings'],
  upperA: ['pushAcross', 'pullAcross', 'pushUp', 'pullDown', 'sideShoulder', 'biceps', 'triceps', 'rearShoulder'],
  upperB: ['pullDown', 'pushUp', 'chest', 'pullAcross', 'rearShoulder', 'triceps', 'biceps', 'sideShoulder'],
  lowerA: ['squat', 'hinge', 'lunge', 'hamstrings', 'calves', 'core'],
  lowerB: ['hinge', 'squat', 'glutes', 'quads', 'calves', 'core'],
  pushA: ['pushAcross', 'pushUp', 'chest', 'sideShoulder', 'triceps', 'core'],
  pushB: ['pushUp', 'pushAcross', 'chest', 'sideShoulder', 'triceps', 'core'],
  pullA: ['pullAcross', 'pullDown', 'rearShoulder', 'biceps', 'core'],
  pullB: ['pullDown', 'pullAcross', 'rearShoulder', 'biceps', 'core'],
  legsA: ['squat', 'hinge', 'lunge', 'hamstrings', 'calves', 'core'],
  legsB: ['hinge', 'squat', 'glutes', 'quads', 'calves', 'core'],
};
export const SPLITS = {
  1: ['fullA'],
  2: ['fullA', 'fullB'],
  3: ['fullA', 'fullB', 'fullC'],
  4: ['upperA', 'lowerA', 'upperB', 'lowerB'],
  5: ['upperA', 'lowerA', 'pushB', 'pullB', 'legsB'],
  6: ['pushA', 'pullA', 'legsA', 'pushB', 'pullB', 'legsB'],
};

export const FOCUS_MOVES = {
  chest: ['chest'],
  back: ['pullAcross'],
  shoulders: ['sideShoulder', 'rearShoulder'],
  arms: ['biceps', 'triceps'],
  legs: ['lunge', 'quads', 'hamstrings'],
  glutes: ['glutes'],
  abs: ['core'],
};

// The muscles whose sets are counted, and how the exercise database names them.
export const MUSCLE_GROUPS = {
  chest: ['chest'],
  back: ['lats', 'upper back'],
  shoulders: ['shoulders'],
  biceps: ['biceps'],
  triceps: ['triceps'],
  quads: ['quads'],
  hamstrings: ['hamstrings'],
  glutes: ['glutes'],
  calves: ['calves'],
  abs: ['abs', 'obliques'],
};
// Small muscles also work in the big lifts, so they need fewer sets of their own.
export const GROUP_SHARE = { biceps: 0.75, triceps: 0.75, calves: 0.6, abs: 0.75, glutes: 0.8 };
export const FOCUS_GROUPS = {
  chest: ['chest'], back: ['back'], shoulders: ['shoulders'], arms: ['biceps', 'triceps'],
  legs: ['quads', 'hamstrings'], glutes: ['glutes'], abs: ['abs'],
};

// Easiest first: [id, from which level]. The app counts 6 MET and up as vigorous.
export const CARDIO = {
  walking: [['brisk-walking', NEW], ['very-brisk-walking', SOME]],
  running: [['brisk-walking', NEW], ['jogging', SOME], ['outdoor-running-6-mph-10-km-h', LONG]],
  cycling: [['leisure-cycling', NEW], ['cycling-moderate', LONG]],
  swimming: [['swimming-slow', NEW], ['swimming-freestyle-front-crawl', LONG]],
  indoor: [['aerobics-low-impact', NEW], ['aerobics', SOME]],
};
export const GYM_CARDIO = {
  cycling: [['stationary-cycling-moderate', NEW]],
  indoor: [['elliptical-trainer', NEW], ['elliptical-trainer-vigorous', LONG]],
};
// Kind to sore knees.
export const SOFT_CARDIO = { running: 'walking' };
