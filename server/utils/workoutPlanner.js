// Plans one week of training, and works out the next week from what was done.
// Everything here is a plain function of its input: nothing is read or saved.
// The reasons behind the numbers, with sources, are in docs/workout-planner.md.
import { exerciseById } from './exerciseLibrary.js';
import {
  BIG_MOVES, CARDIO, DAY_TYPES, FOCUS_GROUPS, FOCUS_MOVES, GROUP_SHARE, GYM_CARDIO, INSTEAD, LADDERS, LEVELS,
  LOWER_MOVES, MAIN_LIFTS, MOVES, MUSCLE_GROUPS, SOFT_CARDIO, SPLITS, kitFor,
} from '../config/workoutPlanData.js';

const DAY = 86400000;
const round = (n, step) => Math.round((n / step) + 1e-9) * step;
const clamp = (n, low, high) => Math.min(high, Math.max(low, n));
const tidy = (n) => Math.round(n * 100) / 100;
const average = (list) => list.reduce((sum, n) => sum + n, 0) / list.length;

export const addDays = (date, n) => new Date(Date.parse(`${date}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);
export const daysBetween = (from, to) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY);
const weekday = (date) => new Date(`${date}T00:00:00Z`).getUTCDay();

export const bmiOf = (weightKg, heightCm) => weightKg / (heightCm / 100) ** 2;

const levelOf = (profile) => LEVELS[profile.experience];
/** Older people and people with a health condition train further from their limit. */
const isGentle = (profile) => profile.age >= 65 || profile.healthCondition;

// ---------------------------------------------------------------- amounts

const isTimed = (e) => e.trackingType === 'duration';
const isWeighted = (e) => !isTimed(e) && e.defaultWeight > 0;
const HARD_WITHOUT_WEIGHTS = new Set(['pull-ups', 'chin-ups', 'pistol-squat', 'pike-push-ups', 'decline-push-ups']);

export const repRange = (profile, move, e) => {
  const level = levelOf(profile);
  const big = BIG_MOVES.has(move);
  if (isTimed(e)) return [20, 60]; // seconds
  if (!isWeighted(e)) return HARD_WITHOUT_WEIGHTS.has(e.id) ? [4, 12] : [8, 20];
  if (isGentle(profile)) return big ? [10, 15] : [12, 15];
  if (profile.goal === 'strength') {
    if (MAIN_LIFTS[move] === e.id) return level === 0 ? [6, 8] : [4, 6];
    return big ? [6, 10] : [8, 12];
  }
  if (!big) return [10, 15];
  return e.equipment === 'barbell' && level > 0 && profile.goal !== 'fitness' ? [6, 10] : [8, 12];
};

const restFor = (profile, move, e) => {
  if (isTimed(e)) return 45;
  if (!BIG_MOVES.has(move)) return 60;
  if (profile.goal === 'strength') return MAIN_LIFTS[move] === e.id && profile.minutes >= 45 ? 180 : 120;
  if (profile.minutes <= 30) return 60; // short days need the time for the sets
  return ['lose_fat', 'fitness'].includes(profile.goal) ? 90 : 120;
};

// How many more reps should still be possible at the end of a set.
const repsLeft = (profile) => (isGentle(profile) || levelOf(profile) === 0 ? 3 : 2);

const STEPS = { barbell: 2.5, smith: 2.5, 'trap bar': 2.5, 'ez bar': 2.5, cable: 2.5, machine: 2.5, 't-bar': 2.5, kettlebell: 2 };
const stepOf = (e, weight) => STEPS[e.equipment] ?? (weight < 10 ? 1 : 2);
const lightest = (e) => ({ barbell: 20, 'trap bar': 20, 'ez bar': 10, smith: 10 })[e.equipment] ?? stepOf(e, 0);
const fitWeight = (e, weight) => tidy(Math.max(lightest(e), round(weight, stepOf(e, weight))));

/** A first guess, on the light side: the user corrects it in the first session. */
const guessWeight = (profile, move, e) => {
  const byLevel = [0.6, 1, 1.4][levelOf(profile)];
  const byBody = clamp(profile.weightKg / 75, 0.7, 1.2);
  const bySex = profile.sex === 'female' ? (LOWER_MOVES.has(move) ? 0.75 : 0.6) : 1;
  const byAge = profile.age >= 60 ? 0.75 : 1;
  return e.defaultWeight * byLevel * byBody * bySex * byAge * (profile.healthCondition ? 0.7 : 1);
};

const heavier = (e, move, weight, big) => {
  const more = weight * (LOWER_MOVES.has(move) ? 0.05 : 0.025) * (big ? 2 : 1);
  return tidy(weight + Math.max(stepOf(e, weight), round(more, stepOf(e, weight))));
};
const lighter = (e, weight, by = 0.925) => {
  const less = fitWeight(e, weight * by);
  return less < weight ? less : Math.max(lightest(e), tidy(weight - stepOf(e, weight)));
};

// The same strength at another number of reps (Epley's formula).
const convert = (weight, reps, toReps) => (weight * (1 + reps / 30)) / (1 + toReps / 30);

const startOf = (profile, move, e, lift) => {
  const [min, max] = repRange(profile, move, e);
  if (isTimed(e)) return { reps: clamp(lift?.reps ?? min, min, 90) };
  if (!isWeighted(e)) return { reps: clamp(lift?.reps ?? min, Math.min(min, 4), Math.max(max, 30)) };
  if (!lift?.weightKg) return { weightKg: fitWeight(e, guessWeight(profile, move, e)), reps: min };
  if (lift.reps > max) return { weightKg: fitWeight(e, convert(lift.weightKg, lift.reps, max)), reps: min };
  if (lift.reps < min) return { weightKg: fitWeight(e, convert(lift.weightKg, lift.reps, min)), reps: min };
  return { weightKg: lift.weightKg, reps: lift.reps };
};

// ---------------------------------------------------------------- choosing

const blockedAreas = (profile, state) => [...(profile.avoid || []), ...(state.pain || [])];

const isPossible = (option, profile, state) => {
  const e = exerciseById(option.id);
  const kit = kitFor(profile);
  const blocked = blockedAreas(profile, state);
  return kit.has(e.equipment) && (!option.needs || kit.has(option.needs)) && !option.hurts.some((area) => blocked.includes(area));
};

/** What could take the place of an exercise, the best first. */
export const alternatives = (profile, state, move, notThese = []) => {
  const fits = (option) => option.level <= levelOf(profile) && !notThese.includes(option.id) && isPossible(option, profile, state);
  const same = MOVES[move].filter(fits);
  const other = (INSTEAD[move] || []).flatMap((m) => MOVES[m].filter(fits).map((option) => ({ ...option, move: m })));
  return [...same.map((option) => ({ ...option, move })), ...other.filter((o) => !same.some((s) => s.id === o.id))];
};

const isEasierThan = (id, other) => LADDERS.some((l) => l.includes(id) && l.indexOf(id) < l.indexOf(other));

const pick = (profile, state, move, slot, today, thisWeek) => {
  const chosen = state.choices?.[slot];
  if (chosen && !today.has(chosen)) {
    for (const m of [move, ...(INSTEAD[move] || [])]) {
      const option = MOVES[m].find((o) => o.id === chosen);
      if (option && isPossible(option, profile, state)) return { ...option, move: m };
    }
    // Reached by getting stronger, so it may belong to another list.
    const option = Object.values(MOVES).flat().find((o) => o.id === chosen);
    if (option && LADDERS.some((l) => l.includes(chosen)) && isPossible(option, profile, state)) return { ...option, move };
  }
  const possible = alternatives(profile, state, move).filter(({ id, move: m }) => {
    const e = exerciseById(id);
    // An empty bar that is already too heavy is no place to start.
    return state.lifts?.[id] || !isWeighted(e) || guessWeight(profile, m, e) >= lightest(e) * 0.8;
  });
  // Knee push-ups add nothing for someone who does push-ups.
  const known = [...possible.map((o) => o.id), ...today];
  const options = possible.filter(({ id }) => !today.has(id) && !known.some((other) => isEasierThan(id, other)));
  const main = profile.goal === 'strength' && options.find((o) => o.id === MAIN_LIFTS[move]);
  if (main) return main;
  const own = options.filter((o) => o.move === move);
  return own.find((o) => !thisWeek.has(o.id)) || own[0] || options.find((o) => !thisWeek.has(o.id)) || options[0];
};

// ---------------------------------------------------------------- the week

/** How many of the chosen days are for strength. The rest are for cardio. */
export const strengthDays = (profile) => {
  const n = profile.days.length;
  const most = isGentle(profile) ? 3 : [3, 5, 6][levelOf(profile)];
  if (profile.goal === 'fitness') return Math.min(most, n <= 2 ? n : n === 3 ? 2 : 3);
  if (profile.goal === 'lose_fat') return Math.min(most, n <= 3 ? n : n - 1, 4);
  if (profile.goal === 'recomp') return Math.min(most, n <= 4 ? n : n - 1);
  return Math.min(most, n);
};

// The `count` dates that leave the most rest between them.
const spread = (dates, count) => {
  let best = null;
  const visit = (from, taken) => {
    if (taken.length === count) {
      const gaps = taken.map((d, i) => (i + 1 < count ? daysBetween(d, taken[i + 1]) : 7 - daysBetween(taken[0], d)));
      const score = Math.min(...gaps);
      if (!best || score > best.score) best = { score, taken };
      return;
    }
    for (let i = from; i < dates.length; i += 1) visit(i + 1, [...taken, dates[i]]);
  };
  visit(0, []);
  return best?.taken ?? [];
};

const BASE_SETS = [8, 11, 14];
const GOAL_SETS = { build_muscle: 1, recomp: 0.95, lose_fat: 0.85, strength: 0.85, fitness: 0.7 };
const MOST_SETS = 20;

export const setTargets = (profile, state) => {
  const focus = new Set((profile.focus || []).flatMap((f) => FOCUS_GROUPS[f]));
  return Object.fromEntries(
    Object.keys(MUSCLE_GROUPS).map((group) => {
      const sets = BASE_SETS[levelOf(profile)] * GOAL_SETS[profile.goal] * (isGentle(profile) ? 0.75 : 1);
      return [group, Math.min(MOST_SETS, sets * (GROUP_SHARE[group] ?? 1) * (focus.has(group) ? 1.35 : 1) * state.volume)];
    })
  );
};

/** A set counts fully for the muscles an exercise is for, and half for those that help. */
export const setsPerMuscle = (exercises) => {
  const total = Object.fromEntries(Object.keys(MUSCLE_GROUPS).map((g) => [g, 0]));
  for (const { id, sets } of exercises) {
    const e = exerciseById(id);
    for (const [group, names] of Object.entries(MUSCLE_GROUPS)) {
      if (e.muscles.some((m) => names.includes(m))) total[group] += sets;
      else if (e.alsoWorks.some((m) => names.includes(m))) total[group] += sets / 2;
    }
  }
  return total;
};

const movesFor = (type, focus = []) => {
  const moves = [...DAY_TYPES[type]];
  const lower = /^(lower|legs)/.test(type);
  const upper = /^(upper|push|pull)/.test(type);
  const extra = [];
  for (const area of focus) {
    const fits = FOCUS_MOVES[area].filter((m) => {
      if (upper && LOWER_MOVES.has(m)) return false;
      if (lower && !LOWER_MOVES.has(m) && m !== 'core') return false;
      if (type.startsWith('push')) return !['pullAcross', 'biceps', 'rearShoulder'].includes(m);
      if (type.startsWith('pull')) return !['chest', 'triceps', 'sideShoulder'].includes(m);
      return true;
    });
    // Another one each day the area comes up, so that it gets its own work.
    if (fits.length) extra.push(fits.find((m) => !moves.slice(0, 4).includes(m)) ?? fits[0]);
  }
  // After the two biggest lifts, while there is still energy; not twice in one day.
  const rest = moves.slice(2).filter((m) => !extra.includes(m));
  return [...moves.slice(0, 2), ...extra.filter((m) => !moves.slice(0, 2).includes(m)), ...rest];
};

const WARM_UP = 5;
const secondsOf = (x) => x.sets * ((x.timed ? x.reps : x.reps * 4) + x.rest) + 60;
export const minutesOf = (exercises) =>
  Math.round(
    (exercises.some((x) => x.kind === 'strength') ? WARM_UP : 0) + exercises.reduce((sum, x) => sum + (x.kind === 'strength' ? secondsOf(x) / 60 : x.minutes), 0)
  );

const CARDIO_GOAL = { lose_fat: 200, fitness: 150, recomp: 120, build_muscle: 90, strength: 90 };
const MOST_CARDIO = 300;
export const cardioGoal = (profile) => (isGentle(profile) ? 150 : CARDIO_GOAL[profile.goal]);
/** A minute of vigorous exercise counts as two moderate ones. */
export const cardioCredit = (met) => (met >= 6 ? 2 : 1);

const chooseCardio = (profile, state) => {
  const soreKnees = blockedAreas(profile, state).includes('knees');
  const kind = (soreKnees && SOFT_CARDIO[profile.cardio]) || profile.cardio;
  const list = (profile.place === 'gym' && GYM_CARDIO[kind]) || CARDIO[kind];
  const level = isGentle(profile) ? 0 : levelOf(profile);
  return exerciseById(list.filter(([, from]) => from <= level).at(-1)[0]);
};

const FINISHER = 10;
const finisherMinutes = (profile, otherDays) => {
  const wanted = { lose_fat: 45, fitness: 45, recomp: 60 }[profile.goal];
  if (!wanted) return 0;
  if (!otherDays && profile.minutes >= 30) return FINISHER;
  return profile.minutes >= wanted ? FINISHER : 0;
};

const planLine = (e, rest) => ({
  id: e.id, name: e.name, muscles: e.muscles, alsoWorks: e.alsoWorks, equipment: e.equipment, target: e.target, ...rest,
});
const timeLine = (id, slot, minutes, kind) => planLine(exerciseById(id), { slot, kind, minutes });

const strengthLine = (profile, state, { move, id }, slot, sets, easy) => {
  const e = exerciseById(id);
  const [repsMin, repsMax] = repRange(profile, move, e);
  const start = startOf(profile, move, e, state.lifts?.[id]);
  return planLine(e, {
    slot, move, kind: 'strength', timed: isTimed(e), sets, repsMin, repsMax,
    reps: easy ? Math.min(start.reps, repsMin) : start.reps,
    ...(start.weightKg ? { weightKg: start.weightKg } : {}),
    guess: Boolean(start.weightKg && !state.lifts?.[id]),
    rest: restFor(profile, move, e),
    left: repsLeft(profile) + (easy ? 2 : 0),
  });
};

// These come last in a day, so a short day never reaches them.
const LAST_IN_LINE = [['abs', 'core'], ['calves', 'calves']];

/** One week of training from `startDate`, as `state` says it should be. */
export const buildWeek = ({ profile, state, number, startDate }) => {
  const dates = Array.from({ length: 7 }, (_, i) => addDays(startDate, i)).filter((d) => profile.days.includes(weekday(d)));
  const lifting = spread(dates, strengthDays(profile));
  const types = SPLITS[lifting.length] || [];
  const otherDays = dates.length - lifting.length;
  const finisher = finisherMinutes(profile, otherDays);
  const balance = profile.age < 65 ? 0 : profile.minutes <= 30 ? 5 : 10;
  const targets = setTargets(profile, state);
  const mostSets = levelOf(profile) === 0 || isGentle(profile) ? 3 : profile.goal === 'strength' ? 5 : 4;

  // 1. Two sets of every movement that fits into the day.
  const thisWeek = new Set();
  const days = lifting.map((date, i) => {
    const type = types[i];
    const today = new Set();
    const room = (profile.minutes - WARM_UP - finisher - balance) * 60;
    const lines = [];
    let used = 0;
    movesFor(type, profile.focus).forEach((move) => {
      const slot = `${type}:${move}`;
      const option = pick(profile, state, move, slot, today, thisWeek);
      if (!option) return;
      const line = strengthLine(profile, state, option, slot, profile.goal === 'strength' && profile.minutes >= 45 && MAIN_LIFTS[option.move] === option.id ? 3 : 2, false);
      // Even the shortest day has two exercises.
      if (lines.length >= 2 && used + secondsOf(line) > room) return;
      used += secondsOf(line);
      lines.push(line);
      today.add(option.id);
    });
    today.forEach((id) => thisWeek.add(id));
    return { date, type, lines, room };
  });
  const all = () => days.flatMap((d) => d.lines);
  const time = (day) => day.lines.reduce((sum, x) => sum + secondsOf(x), 0);
  const focusMoves = new Set((profile.focus || []).flatMap((area) => FOCUS_MOVES[area]));
  const groupsOf = (line) => Object.keys(MUSCLE_GROUPS).filter((g) => line.muscles.some((m) => MUSCLE_GROUPS[g].includes(m)));

  // 2. Small exercises for muscles that already get enough go out.
  for (const day of days) {
    for (const line of [...day.lines].reverse()) {
      if (BIG_MOVES.has(line.move) || day.lines.length <= 4) continue;
      const without = setsPerMuscle(all().filter((x) => x !== line));
      if (groupsOf(line).every((g) => without[g] >= targets[g])) day.lines = day.lines.filter((x) => x !== line);
    }
  }

  // 3. A muscle that got nothing, because its exercise comes last in the day, gets one after all:
  // in the time that is free, or in place of a small exercise the week can do without.
  for (const [group, move] of LAST_IN_LINE) {
    if (setsPerMuscle(all())[group] > 0) continue;
    const places = days.filter((d) => d.type.startsWith('full') || DAY_TYPES[d.type].includes(move)).flatMap((day) => {
      const slot = `${day.type}:${move}`;
      const option = pick(profile, state, move, slot, new Set(day.lines.map((x) => x.id)), thisWeek);
      return option ? [{ day, free: day.room - time(day), lineWith: (sets) => strengthLine(profile, state, option, slot, sets, false) }] : [];
    });
    const roomiest = places.sort((a, b) => b.free - a.free)[0];
    if (!roomiest) continue;
    const sets = [2, 1].find((n) => secondsOf(roomiest.lineWith(n)) <= roomiest.free);
    if (sets) {
      roomiest.day.lines.push(roomiest.lineWith(sets));
      continue;
    }
    // One that was there last week stays more easily, so that it does not come and go.
    const enough = places.some(({ day }) => state.choices?.[`${day.type}:${move}`]) ? 0.25 : 0.5;
    const swaps = places.flatMap((place) => place.day.lines.map((out) => {
      const without = setsPerMuscle(all().filter((x) => x !== out));
      return { ...place, out, spare: Math.min(...groupsOf(out).map((g) => without[g] / targets[g])) };
    })).filter(({ out, spare, free, lineWith }) =>
      !BIG_MOVES.has(out.move) && !focusMoves.has(out.move) && spare >= enough && secondsOf(lineWith(1)) <= free + secondsOf(out));
    const best = swaps.sort((a, b) => b.spare - a.spare)[0];
    if (!best) continue;
    const fits = secondsOf(best.lineWith(2)) <= best.free + secondsOf(best.out) ? 2 : 1;
    best.day.lines = [...best.day.lines.filter((x) => x !== best.out), best.lineWith(fits)];
  }

  // 4. More sets where a muscle is furthest from its target, as long as there is time.
  for (;;) {
    const have = setsPerMuscle(all());
    let best = null;
    for (const day of days) {
      for (const line of day.lines) {
        if (line.sets >= mostSets || time(day) + line.reps * (line.timed ? 1 : 4) + line.rest > day.room) continue;
        if (groupsOf(line).some((g) => have[g] >= MOST_SETS)) continue;
        const need = Math.max(0, ...groupsOf(line).map((g) => (targets[g] - have[g]) / targets[g]));
        // The set has to bring the muscle closer to its target, not past it.
        if (!groupsOf(line).some((g) => targets[g] - have[g] >= 0.5)) continue;
        const score = need - line.sets * 0.02;
        if (!best || score > best.score) best = { score, line };
      }
    }
    if (!best) break;
    best.line.sets += 1;
  }

  // 5. After a poor week or a break there is a limit. Lower targets alone change nothing
  // when time already kept the sets below them.
  if (state.mostSets) {
    const count = () => all().reduce((sum, x) => sum + x.sets, 0);
    const limit = Math.max(state.mostSets, Math.ceil(count() * 0.6));
    while (count() > limit) {
      const have = setsPerMuscle(all());
      const plenty = (line) => Math.min(...groupsOf(line).map((g) => have[g] / targets[g]));
      const line = all().filter((x) => x.sets > 1).sort((a, b) => b.sets - a.sets || plenty(b) - plenty(a))[0];
      if (!line) break;
      line.sets -= 1;
    }
  }

  // 6. An easy week: the same exercises and weights, half the sets.
  if (state.easyWeek) {
    for (const day of days) {
      day.lines = day.lines.map((line) =>
        strengthLine(profile, state, line, line.slot, Math.ceil(line.sets / 2), true)
      );
    }
  }

  // 7. Cardio: on the other days, after strength when there is time, and what is left as walks.
  const cardio = chooseCardio(profile, state);
  const credit = cardioCredit(cardio.met);
  const wanted = round(state.cardio * (state.easyWeek ? 0.8 : 1), 5);
  let left = wanted;
  const plan = days.map(({ date, type, lines }) => {
    const exercises = [...lines];
    if (balance) exercises.push(timeLine('tai-chi', `${type}:balance`, balance, 'mobility'));
    const minutes = Math.min(finisher, Math.ceil(left / credit / 5) * 5);
    if (minutes > 0) {
      exercises.push(timeLine(cardio.id, `${type}:cardio`, minutes, 'cardio'));
      left -= minutes * credit;
    }
    return { date, type, exercises };
  });
  const cardioDates = dates.filter((d) => !lifting.includes(d));
  cardioDates.forEach((date, i) => {
    const share = round(left / credit / (cardioDates.length - i), 5);
    const minutes = clamp(share, 10, profile.minutes - 5 - balance);
    left -= minutes * credit;
    const exercises = [timeLine(cardio.id, 'cardio:cardio', minutes, 'cardio')];
    if (balance) exercises.push(timeLine('tai-chi', 'cardio:balance', balance, 'mobility'));
    exercises.push(timeLine('stretching', 'cardio:stretch', 5, 'mobility'));
    plan.push({ date, type: 'cardio', exercises });
  });
  plan.sort((a, b) => a.date.localeCompare(b.date));

  const sets = setsPerMuscle(all());
  const walk = left >= 10 ? round(left, 5) : 0;
  const strong = Object.fromEntries(all().map((x) => [x.slot, x.id]));
  return {
    number,
    startDate,
    endDate: addDays(startDate, 6),
    easyWeek: Boolean(state.easyWeek),
    days: plan.map((day) => ({ ...day, minutes: minutesOf(day.exercises), status: 'planned' })),
    muscles: Object.keys(MUSCLE_GROUPS).map((group) => ({ group, sets: sets[group], target: Math.round(targets[group]) })),
    cardio: { target: wanted, walk },
    tips: tipsFor(profile, sets, targets),
    // Next week keeps the same exercises, so that progress can be seen.
    state: { ...state, choices: { ...state.choices, ...strong } },
  };
};

/** The same place in the day, filled with another exercise. */
export const swapLine = (profile, state, line, toId) => {
  const option = alternatives(profile, state, line.move).find((o) => o.id === toId);
  return option && strengthLine(profile, state, option, line.slot, line.sets, state.easyWeek);
};

const tipsFor = (profile, sets, targets) => {
  const tips = [];
  const kit = kitFor(profile);
  if (sets.back < targets.back / 2 && !kit.has('band') && !kit.has('dumbbells')) tips.push('pullKit');
  const short = Object.keys(sets).filter((g) => sets[g] < targets[g] * 0.6 && g !== 'calves' && !(g === 'back' && tips.length));
  if (short.length >= 3 || !sets.calves) tips.push('moreTime');
  return tips;
};

/** Where a new plan starts. `history` is what the user has logged before: [{ id, weightKg, reps }], newest first. */
export const firstState = (profile, history = []) => {
  const lifts = {};
  for (const { id, weightKg, reps } of history) {
    if (!lifts[id] && reps > 0) lifts[id] = weightKg > 0 ? { weightKg, reps } : { reps };
  }
  return {
    volume: levelOf(profile) === 0 ? 0.85 : 1,
    cardio: round(cardioGoal(profile) * [0.5, 0.75, 1][isGentle(profile) ? 0 : levelOf(profile)], 5),
    weeks: 0,
    easyWeek: false,
    lifts, choices: {}, pain: [],
  };
};

/** The state after the user changed the settings: what they can lift stays. */
export const adjustState = (state, before, after) => {
  const fresh = firstState(after);
  const same = before.goal === after.goal && before.experience === after.experience && isGentle(before) === isGentle(after);
  // Another goal or place asks for other exercises.
  const sameKit = after.place === before.place && String(after.extras) === String(before.extras);
  // The limit after a poor week was counted for the days and minutes of that time.
  const { mostSets, ...rest } = state;
  const sameTime = after.minutes === before.minutes && after.days.length === before.days.length;
  return { ...rest, ...(mostSets && same && sameKit && sameTime ? { mostSets } : {}), choices: same && sameKit ? state.choices : {}, volume: same ? state.volume : fresh.volume, cardio: same ? state.cardio : Math.max(fresh.cardio, Math.min(state.cardio, cardioGoal(after))) };
};

// ---------------------------------------------------------------- after a week

const possibleRung = (id, by, profile, state) => {
  const ladder = LADDERS.find((l) => l.includes(id));
  if (!ladder) return null;
  const options = Object.values(MOVES).flat();
  for (let i = ladder.indexOf(id) + by; i >= 0 && i < ladder.length; i += by) {
    const option = options.find((o) => o.id === ladder[i]);
    // `level` is only where people start; whoever gets here has earned it.
    if (option ? isPossible(option, profile, state) : kitFor(profile).has(exerciseById(ladder[i]).equipment)) return ladder[i];
  }
  return null;
};

/** What to do with one exercise next time: { code, lift, id? }. */
export const nextLift = (profile, state, line, result, number = 1) => {
  const e = exerciseById(line.id);
  const reps = result.reps.filter((n) => n > 0);
  if (!reps.length) return null;
  const all = reps.length >= line.sets;
  const least = Math.min(...reps);
  const mean = average(reps);
  const { effort } = result;

  if (line.timed) {
    const better = all && least >= line.reps && effort !== 'hard' && line.reps < 90;
    return better ? { code: 'longer', lift: { reps: Math.min(90, line.reps + (effort === 'easy' ? 10 : 5)) } } : { code: 'same', lift: { reps: line.reps } };
  }

  if (!line.weightKg) {
    if (all && least >= line.repsMax && effort !== 'hard') {
      const id = possibleRung(line.id, 1, profile, state);
      if (id) return { code: 'harderMove', id, lift: { reps: repRange(profile, line.move, exerciseById(id))[0] } };
      return least >= 30 ? { code: 'same', lift: { reps: 30 } } : { code: 'moreReps', lift: { reps: Math.min(30, least + 2) } };
    }
    if (mean < line.repsMin && effort === 'hard') {
      const id = possibleRung(line.id, -1, profile, state);
      if (id) return { code: 'easierMove', id, lift: { reps: repRange(profile, line.move, exerciseById(id))[0] } };
      return { code: 'fewerReps', lift: { reps: Math.max(4, Math.floor(mean)) } };
    }
    if (all && least >= line.reps && effort !== 'hard') {
      return { code: 'moreReps', lift: { reps: Math.min(line.repsMax, Math.max(least, line.reps) + (effort === 'easy' ? 2 : 1)) } };
    }
    return { code: 'same', lift: { reps: line.reps } };
  }

  // The weight that was really used counts, not the one that was planned.
  const weight = result.weightKg || line.weightKg;
  const tooHeavy = mean < line.repsMin - 1 || (effort === 'hard' && mean < line.repsMin);
  if (tooHeavy) return { code: 'lighter', lift: { weightKg: lighter(e, weight, mean < line.repsMin - 3 ? 0.875 : 0.925), reps: line.repsMin } };
  const top = all && least >= line.repsMax && effort !== 'hard';
  // The first weeks look for the right weight, so an easy one goes up at once.
  const wrongGuess = number <= 2 && all && least >= line.reps && effort === 'easy';
  if (top || wrongGuess) {
    return { code: 'heavier', lift: { weightKg: heavier(e, line.move, weight, effort === 'easy'), reps: line.repsMin } };
  }
  if (all && least >= line.reps && effort !== 'hard') {
    const more = clamp(Math.max(least, line.reps) + (effort === 'easy' ? 2 : 1), line.repsMin, line.repsMax);
    return { code: 'moreReps', lift: { weightKg: weight, reps: more } };
  }
  return { code: 'same', lift: { weightKg: weight, reps: clamp(Math.min(line.reps, Math.round(mean)), line.repsMin, line.repsMax) } };
};

/** Change in body weight in % a week: a straight line through the weigh-ins of the last four weeks. */
export const weightTrend = (weights, today) => {
  const recent = weights.filter((w) => w.date <= today && daysBetween(w.date, today) <= 28).sort((a, b) => a.date.localeCompare(b.date));
  if (!recent.length) return { latest: null, percent: null };
  const latest = average(recent.filter((w) => daysBetween(w.date, recent.at(-1).date) < 7).map((w) => w.kg));
  // Water alone moves the weight by a kilo from day to day, so two weeks are the least.
  if (recent.length < 3 || daysBetween(recent[0].date, recent.at(-1).date) < 12) return { latest: tidy(latest), percent: null };
  const x = recent.map((w) => daysBetween(recent[0].date, w.date) / 7);
  const y = recent.map((w) => w.kg);
  const [mx, my] = [average(x), average(y)];
  const slope = x.reduce((sum, v, i) => sum + (v - mx) * (y[i] - my), 0) / x.reduce((sum, v) => sum + (v - mx) ** 2, 0);
  return { latest: tidy(latest), percent: tidy((slope / my) * 100) };
};

/** The change in body weight a week that suits the goal, in %. */
export const WEIGHT_RANGE = { lose_fat: [-1, -0.5], build_muscle: [0.25, 0.5] };

/** Weeks to the target weight, or null when there is none or it is not getting closer. */
export const weeksToTarget = (profile, weightKg, percent = null) => {
  const range = WEIGHT_RANGE[profile.goal];
  if (!range || !profile.targetWeightKg || !weightKg) return null;
  const left = profile.targetWeightKg - weightKg;
  if (Math.sign(left) !== Math.sign(range[0])) return 0;
  const pace = percent ?? average(range);
  if (Math.sign(pace) !== Math.sign(left) || Math.abs(pace) < 0.05) return null;
  return Math.ceil(Math.abs(left) / ((Math.abs(pace) / 100) * weightKg));
};

/** Protein for the day in grams: 1.6 g per kg, of a healthy weight when the body weight is higher. */
export const proteinFor = (profile, weightKg) => {
  const most = 25 * (profile.heightCm / 100) ** 2;
  return round(Math.min(weightKg, most) * 1.6, 5);
};

const MOST_VOLUME = [1.2, 1.35, 1.5];
const LONG_BREAK = 14;

/**
 * Looks back on a week and decides about the next one.
 * week: as saved, with `days[].status` and `days[].exercises[].result`
 * weights: [{ date, kg }]; extraCardio: minutes done outside the plan
 * checkIn: { energy: low|ok|high, soreness: low|ok|high, pain: [area] }
 * fed: there is a meal plan. It answers to the weight, so the workouts must not do the same a second time.
 */
export const reviewWeek = ({ profile, week, weights = [], extraCardio = 0, checkIn = {}, today, fed = false }) => {
  const { state } = week;
  const planned = week.days.length;
  const doneDays = week.days.filter((d) => d.status === 'done');
  const done = doneDays.length;
  const share = planned ? done / planned : 0;
  const pain = checkIn.pain || [];
  const startDate = [addDays(week.endDate, 1), today].sort().at(-1);
  const away = daysBetween(addDays(week.endDate, 1), startDate);
  const longBreak = away >= LONG_BREAK || (done === 0 && away >= LONG_BREAK - 7);

  const next = { ...state, lifts: { ...state.lifts }, choices: { ...state.choices }, pain, easyWeek: false };

  // --- each exercise, by the last time it was done
  const last = new Map();
  const byDate = [...doneDays].sort((a, b) => (a.doneOn || a.date).localeCompare(b.doneOn || b.date));
  for (const day of byDate) {
    for (const line of day.exercises) if (line.kind === 'strength' && line.result?.done) last.set(line.id, line);
  }
  const lines = [...last.values()];
  const answers = lines
    .map((line) => ({ line, next: nextLift(profile, next, line, line.result, week.number) }))
    .filter((a) => a.next);
  const shareOf = (test) => (answers.length ? answers.filter(test).length / answers.length : 0);

  // --- how the body coped
  const signs = [
    checkIn.energy === 'low',
    checkIn.soreness === 'high',
    shareOf(({ line }) => line.result.effort === 'hard') >= 0.6,
    shareOf((a) => ['lighter', 'easierMove', 'fewerReps'].includes(a.next.code)) >= 0.4,
  ].filter(Boolean).length;
  const weeks = state.easyWeek ? 0 : state.weeks + (share >= 0.5 ? 1 : 0);
  const easyAfter = levelOf(profile) === 0 ? 7 : 5;

  let decision;
  if (longBreak) decision = 'return';
  else if (done === 0) decision = 'repeat';
  else if (state.easyWeek) decision = 'resume';
  else if (signs >= 2) decision = weeks >= 3 ? 'easyWeek' : 'easier';
  else if (weeks >= easyAfter) decision = 'easyWeek';
  else if (share < 0.5) decision = 'smaller';
  else if (share < 0.8 || signs === 1 || pain.length) decision = 'steady';
  else decision = 'progress';

  // --- weights and reps
  const changes = [];
  const holdBack = decision === 'easier' || decision === 'return';
  if (!state.easyWeek) {
    for (const { line, next: answer } of answers) {
      const up = ['heavier', 'moreReps', 'longer', 'harderMove'].includes(answer.code);
      const { id = line.id, code, lift } = holdBack && up
        ? { code: 'same', lift: { reps: line.reps, ...(line.weightKg ? { weightKg: line.result.weightKg || line.weightKg } : {}) } }
        : answer;
      next.lifts[id] = lift;
      if (id !== line.id) {
        for (const [slot, chosen] of Object.entries(next.choices)) if (chosen === line.id) next.choices[slot] = id;
      }
      changes.push({
        id, code, name: line.name, timed: line.timed,
        ...(id !== line.id ? { toName: exerciseById(id).name } : {}),
        ...(line.weightKg ? { fromKg: line.result.weightKg || line.weightKg, toKg: lift.weightKg } : {}),
        fromReps: line.reps, toReps: lift.reps,
      });
    }
  }
  if (decision === 'return') {
    for (const [id, lift] of Object.entries(next.lifts)) {
      if (lift.weightKg) next.lifts[id] = { ...lift, weightKg: lighter(exerciseById(id), lift.weightKg, 0.9) };
    }
  }

  // --- cardio, counting what was done outside the plan
  const planCardio = doneDays
    .flatMap((d) => d.exercises)
    .filter((x) => x.kind === 'cardio' && x.result?.done)
    .reduce((sum, x) => sum + (x.result.minutes || x.minutes) * cardioCredit(exerciseById(x.id).met), 0);
  const cardioDone = Math.round(planCardio + extraCardio);

  // --- amount of training
  const volumeBy = { return: 0.8, easier: 0.85, smaller: 0.85, progress: 1.07 }[decision] ?? 1;
  next.volume = tidy(clamp(state.volume * volumeBy, 0.6, isGentle(profile) ? 1.1 : MOST_VOLUME[levelOf(profile)]));
  const setsNow = week.days.flatMap((d) => d.exercises).reduce((sum, x) => sum + (x.sets || 0), 0);
  // An easy week has half the sets, so it says nothing about the normal amount.
  if (volumeBy < 1 && !state.easyWeek) next.mostSets = Math.min(setsNow - 1, Math.floor(setsNow * volumeBy));
  else if (volumeBy > 1 && state.mostSets) next.mostSets = state.mostSets + Math.max(2, Math.round(state.mostSets * 0.07));
  next.weeks = decision === 'return' || decision === 'easyWeek' ? 0 : weeks;
  next.easyWeek = decision === 'easyWeek';
  let cardio = state.cardio * ({ return: 0.8, easier: 0.9, smaller: 0.85 }[decision] ?? 1);
  if (decision === 'progress' && cardioDone >= week.cardio.target * 0.8 && cardio < cardioGoal(profile)) {
    cardio = Math.min(cardioGoal(profile), cardio + Math.max(10, cardio * 0.1));
  }

  // --- body weight
  const { latest, percent } = weightTrend(weights, today);
  const notes = [];
  const range = WEIGHT_RANGE[profile.goal];
  const reached = range && latest && profile.targetWeightKg
    && (profile.goal === 'lose_fat' ? latest <= profile.targetWeightKg : latest >= profile.targetWeightKg);
  if (reached) notes.push({ code: 'reached' });
  else if (range && !fed && percent !== null) {
    const [low, high] = range;
    const thin = latest && bmiOf(latest, profile.heightCm) < 20;
    if (percent < low - 0.1) {
      notes.push({ code: profile.goal === 'lose_fat' ? 'tooFast' : 'gainMore' });
      if (profile.goal === 'lose_fat') cardio *= 0.85;
    } else if (percent > high + 0.1) {
      if (profile.goal === 'build_muscle') notes.push({ code: 'gainLess' });
      else if (share < 0.8) notes.push({ code: 'firstTrain' });
      else if (!thin) {
        notes.push({ code: 'tooSlow' });
        if (['progress', 'steady'].includes(decision)) cardio *= 1.15;
      }
    } else notes.push({ code: 'onPace' });
  } else if (range && !fed) notes.push({ code: 'weighMore' });
  next.cardio = clamp(round(cardio, 5), 30, MOST_CARDIO);

  if (pain.length) notes.push({ code: 'pain', areas: pain });
  if (decision === 'smaller' || decision === 'repeat') notes.push({ code: 'fewerDays' });

  return {
    startDate,
    state: next,
    review: {
      decision, planned, done, signs,
      cardioDone, cardioTarget: week.cardio.target, nextCardio: next.cardio,
      weightKg: latest, weightPercent: percent, weeksLeft: reached ? 0 : weeksToTarget(profile, latest ?? profile.weightKg, percent),
      changes, notes,
    },
  };
};
