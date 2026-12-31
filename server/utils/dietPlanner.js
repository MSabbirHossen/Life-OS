// Plans one week of meals, and works out the next week from what was eaten, trained and weighed.
// Fixed rules only, no AI. Everything here is a plain function: nothing is read or saved.
// The reasons behind the numbers, with sources, are in docs/diet-planner.md.
import { foodById } from './foodLibrary.js';
import { addDays, bmiOf, daysBetween, weightTrend } from './workoutPlanner.js';
import { DAY_PATTERNS, MAINS, PLANT_MAINS, POOLS, STYLE_RULES, WORK } from '../config/dietPlanData.js';

const KCAL_PER_KG = 7700; // energy in one kilo of body weight
const DAILY = KCAL_PER_KG / 7;
const LEAST_KCAL = { female: 1200, male: 1500 };
const round = (n, step) => Math.round((n / step) + 1e-9) * step;
const clamp = (n, low, high) => Math.min(high, Math.max(low, n));
const tidy = (n) => Math.round(n * 10) / 10;
const average = (list) => (list.length ? list.reduce((sum, n) => sum + n, 0) / list.length : 0);
const weekday = (date) => new Date(`${date}T00:00:00Z`).getUTCDay();

// ---------------------------------------------------------------- energy

/** Energy the body needs at rest (Mifflin-St Jeor). */
export const restingNeed = ({ sex, age, heightCm, weightKg }) => 10 * weightKg + 6.25 * heightCm - 5 * age + (sex === 'female' ? -161 : 5);

/** The change in body weight to aim for, in % a week. */
export const PACE = {
  lose_fat: { gentle: -0.35, steady: -0.5, faster: -0.75 },
  maintain: { gentle: 0, steady: 0, faster: 0 },
  build_muscle: { gentle: 0.2, steady: 0.3, faster: 0.45 },
};

// Of the energy a workout log shows, about 60% is really extra: the log also counts what
// the body uses at rest, and the body saves some of it later in the day.
const REALLY_EXTRA = 0.6;
export const trainingKcal = (burned) => burned * REALLY_EXTRA;
/** One session when nothing is logged yet: moderate exercise for as long as the workouts are planned, or 45 minutes. */
const usualSession = (profile) => trainingKcal(5 * profile.weightKg * ((profile.sessionMinutes ?? 45) / 60));

/** What a day of food should hold on average, and how that number came about. */
export const energyFor = (profile, state) => {
  const base = restingNeed(profile) * WORK[profile.work];
  const training = state.training / 7;
  const need = base + training + state.fix;
  const floor = LEAST_KCAL[profile.sex];
  let gap = state.rest ? 0 : (PACE[profile.goal][profile.pace] / 100) * profile.weightKg * DAILY * state.pace;
  if (gap < 0) gap = -Math.min(-gap, need * 0.25, 750);
  const kcal = Math.max(floor, round(need + gap + (state.nudge ?? 0), 10));
  return { resting: Math.round(restingNeed(profile)), training: Math.round(training), need: Math.round(need), kcal, floor, atFloor: kcal === floor && need + gap < floor - 5 };
};

/** Protein for the day in grams, of a healthy weight when the body weight is higher. */
export const proteinGoal = (profile) => {
  const kg = Math.min(profile.weightKg, 25 * (profile.heightCm / 100) ** 2);
  const trains = profile.trainDays.length >= 2;
  // Muscle is also built while the weight stays the same.
  const builds = profile.goal !== 'maintain' || ['recomp', 'strength'].includes(profile.purpose);
  const perKg = Math.max(
    trains && builds ? 1.6 : profile.goal === 'maintain' ? 1.2 : 1.4,
    STYLE_RULES[profile.style].protein ?? 0,
  );
  return round(kg * perKg, 5);
};

/** Weeks to the target weight at this pace, or null when it is not getting closer. */
export const weeksLeft = (profile, energy, weightKg = profile.weightKg) => {
  if (!profile.targetWeightKg || profile.goal === 'maintain') return null;
  const left = profile.targetWeightKg - weightKg;
  if (Math.sign(left) !== (profile.goal === 'lose_fat' ? -1 : 1)) return 0;
  const pace = (energy.kcal - energy.need) / DAILY;
  return Math.sign(pace) === Math.sign(left) && Math.abs(pace) >= 0.05 ? Math.ceil(left / pace) : null;
};

// ---------------------------------------------------------------- choosing foods

const islamicMonth = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { month: 'numeric', timeZone: 'UTC' });
export const isRamadan = (date) => parseInt(islamicMonth.format(new Date(`${date}T00:00:00Z`)), 10) === 9;
const isFasting = (profile, date) => profile.fastDays.includes(weekday(date)) || (profile.ramadan && isRamadan(date));

const EATEN = { all: ['meat', 'fish', 'egg', 'milk'], fish: ['fish', 'egg', 'milk'], vegetarian: ['egg', 'milk'], vegan: [] };

const isAllowed = (profile, f) =>
  (!f.animal || EATEN[profile.eats].includes(f.animal)) && !f.has.some((x) => profile.avoid.includes(x));

/** The foods this person can have in a place, their own kitchen first. */
export const optionsFor = (profile, role, { out = [], kind } = {}) => {
  const allowed = POOLS[role].filter((f) => isAllowed(profile, f) && (!kind || f.kind === kind));
  const own = allowed.filter((f) => profile.cuisine === 'mixed' || f.cuisines.includes(profile.cuisine));
  const pool = own.length ? own : allowed;
  const liked = pool.filter((f) => !out.includes(f.id));
  return liked.length ? liked : pool;
};

const chooser = (profile, state, number) => {
  const { whole } = STYLE_RULES[profile.style];
  return (role, turn, used, kind) => {
    let pool = optionsFor(profile, role, { out: state.out, kind });
    // Last resorts only stand in when there is nothing else.
    if (pool.some((f) => !f.fallback)) pool = pool.filter((f) => !f.fallback);
    if (whole && pool.some((f) => f.whole)) pool = pool.filter((f) => f.whole);
    if (profile.style === 'dash' && pool.some((f) => f.lean)) pool = pool.filter((f) => f.lean || f.kind !== 'dairy');
    const fresh = pool.filter((f) => !used.has(f.id));
    if (fresh.length) pool = fresh;
    return pool.length ? pool[(turn + (number - 1) * 2) % pool.length] : null;
  };
};

const mainKinds = (profile, state) => {
  const has = (kind) => optionsFor(profile, 'main', { out: state.out, kind }).length > 0;
  const meat = ['fish', 'chicken', 'red'].some(has);
  const kinds = (meat ? MAINS[profile.style] : PLANT_MAINS).filter(has);
  return kinds.length ? kinds : ['pulse'];
};

// ---------------------------------------------------------------- portions

const isPer100 = (unit) => unit === 'gram' || unit === 'ml';

/** A food with an amount, and what is in it. */
export const portionOf = (role, slot, option, amount) => {
  const f = foodById(option.id);
  const times = isPer100(f.unit) ? amount / 100 : amount;
  return {
    slot, role, id: f.id, name: f.name, unit: f.unit, amount,
    kcal: Math.round(f.caloriesPerUnit * times),
    protein: tidy(f.proteinPerUnit * times), carbs: tidy(f.carbsPerUnit * times), fat: tidy(f.fatPerUnit * times),
  };
};

const PRODUCE = ['veg', 'salad', 'fruit', 'dates'];
const sums = (lines) => lines.reduce(
  (all, l) => ({ kcal: all.kcal + l.kcal, protein: all.protein + l.protein, carbs: all.carbs + l.carbs, fat: all.fat + l.fat }),
  { kcal: 0, protein: 0, carbs: 0, fat: 0 },
);

const SIZES = { grain: 0.4, morningGrain: 0.4, main: 0.4, morningProtein: 0.35, veg: 0.5, salad: 0.4, fruit: 0, oil: 0.3 };

/** Finds the amounts: one step up or down at a time, always the one that brings the day closest to its numbers. */
const fitPortions = (lines, meals, target, rules) => {
  const bigEater = target.kcal > 2600 ? 1.4 : 1;
  const items = lines.map((l) => {
    const f = foodById(l.option.id);
    const [low, step, most] = l.option.portion;
    const high = ['grain', 'morningGrain', 'main', 'extra'].includes(l.role) ? round(most * bigEater, step) : most;
    const per = isPer100(f.unit) ? 100 : 1;
    const start = clamp(low + round((high - low) * (SIZES[l.role] ?? 0.3), step), low, high);
    return { low, step, high, start, amount: start, meal: l.meal, k: f.caloriesPerUnit / per, p: f.proteinPerUnit / per, c: f.carbsPerUnit / per, f: f.fatPerUnit / per };
  });
  const outside = (value, [low, high]) => Math.max(0, low - value, value - high);
  const cost = () => {
    let [k, p, c, f, odd] = [0, 0, 0, 0, 0];
    const inMeal = {};
    for (const x of items) {
      k += x.k * x.amount;
      p += x.p * x.amount;
      c += x.c * x.amount;
      f += x.f * x.amount;
      inMeal[x.meal] = (inMeal[x.meal] ?? 0) + x.k * x.amount;
      odd += ((x.amount - x.start) / (x.high - x.low || 1)) ** 2;
    }
    const energy = (k - target.kcal) / target.kcal;
    const short = Math.max(0, target.protein - p) / target.protein;
    const much = Math.max(0, p - target.protein * 1.25) / target.protein;
    const share = meals.reduce((sum, m) => sum + ((inMeal[m.slot] ?? 0) / target.kcal - m.share) ** 2, 0);
    return energy ** 2 * 400 + short ** 2 * 60 + much ** 2 * 10
      + outside((f * 9) / target.kcal, rules.fat) ** 2 * 60 + outside((c * 4) / target.kcal, rules.carbs) ** 2 * 60
      + share * 4 + odd * 0.012;
  };
  let now = cost();
  for (let round_ = 0; round_ < 300; round_ += 1) {
    let best = null;
    for (const x of items) {
      for (const by of [x.step, -x.step]) {
        const before = x.amount;
        const after = before + by;
        if (after < x.low - 1e-9 || after > x.high + 1e-9) continue;
        x.amount = after;
        const c = cost();
        x.amount = before;
        if (c < now - 1e-9 && (!best || c < best.c)) best = { x, after, c };
      }
    }
    if (!best) break;
    best.x.amount = best.after;
    now = best.c;
  }
  return items.map((x) => tidy(x.amount));
};

const dayTotals = (meals) => {
  const lines = meals.flatMap((m) => m.lines);
  const total = sums(lines);
  const produce = lines.filter((l) => PRODUCE.includes(l.role))
    .reduce((sum, l) => sum + (isPer100(l.unit) ? l.amount : l.amount * foodById(l.id).servingG), 0);
  return { kcal: Math.round(total.kcal), protein: Math.round(total.protein), carbs: Math.round(total.carbs), fat: Math.round(total.fat), produce: Math.round(produce) };
};

// ---------------------------------------------------------------- a week

const tipsFor = (profile, energy, days) => {
  const bmi = bmiOf(profile.weightKg, profile.heightCm);
  return [
    (bmi < 18.5 || bmi >= 35) && 'doctorWeight',
    energy.atFloor && 'floor',
    profile.eats === 'vegan' && 'vegan',
    days.some((d) => d.fasting) && 'fasting',
    'raw', 'oil', 'salt', 'season',
  ].filter(Boolean);
};

/** Glasses of 250 ml to drink a day; food brings the rest of the water. */
export const waterGlasses = (profile) => (profile.sex === 'female' ? 7 : 8);

/** One week of meals. `state` is what earlier weeks have taught. */
export const buildWeek = ({ profile, state, number, startDate }) => {
  const energy = energyFor(profile, state);
  const protein = proteinGoal(profile);
  const choose = chooser(profile, state, number);
  const kinds = mainKinds(profile, state);
  const rules = STYLE_RULES[profile.style];
  const dates = Array.from({ length: 7 }, (_, i) => addDays(startDate, i));

  // Training days get more and rest days less; the week stays the same.
  const training = dates.filter((d) => profile.trainDays.includes(weekday(d))).length;
  let more = training ? Math.min(250, state.training / training) : 0;
  if (training && training < 7) more = Math.min(more, ((energy.kcal - energy.floor) * 7) / training);

  let mains = (number - 1) * 5;
  const turns = {};
  const days = dates.map((date) => {
    const trains = profile.trainDays.includes(weekday(date));
    const fasting = isFasting(profile, date);
    const target = { kcal: round(energy.kcal + (more * ((trains ? 7 : 0) - training)) / 7, 10), protein };
    const pattern = DAY_PATTERNS[fasting ? 'fasting' : profile.pattern];
    const used = new Set();
    const lines = [];
    for (const meal of pattern) {
      let kind = null;
      for (const role of meal.roles) {
        if (role === 'main') {
          kind = kinds[mains % kinds.length];
          mains += 1;
        }
        // A meal built around lentils needs no second bowl of them.
        if (role === 'pulse' && kind === 'pulse') continue;
        const key = role === 'main' ? `main:${kind}` : role;
        turns[key] = (turns[key] ?? -1) + 1;
        const option = choose(role, turns[key], used, role === 'main' ? kind : undefined);
        if (!option) continue;
        if (role !== 'oil') used.add(option.id);
        lines.push({ meal: meal.slot, role, option });
      }
    }
    const amounts = fitPortions(lines, pattern, target, rules);
    const meals = pattern.map(({ slot, type }) => ({
      slot, type,
      lines: lines.flatMap((l, i) => (l.meal === slot ? [portionOf(l.role, `${slot}:${l.role}`, l.option, amounts[i])] : [])),
    }));
    return { date, trains, fasting, target, meals, ...dayTotals(meals) };
  });

  return {
    number, startDate, endDate: addDays(startDate, 6),
    energy, protein, water: waterGlasses(profile), days,
    tips: tipsFor(profile, energy, days),
    state: { ...state, kcal: energy.kcal },
  };
};

/** Other foods for the same place, in an amount that does the same job. */
export const alternatives = (profile, day, line) => {
  const inDay = new Set(day.meals.flatMap((m) => m.lines.map((l) => l.id)));
  const forProtein = ['main', 'morningProtein', 'protein', 'dairy'].includes(line.role);
  const wanted = forProtein ? line.protein : line.kcal;
  return optionsFor(profile, line.role).filter((o) => !inDay.has(o.id)).map((o) => {
    const [low, step, high] = o.portion;
    const one = portionOf(line.role, line.slot, o, isPer100(foodById(o.id).unit) ? 100 : 1);
    const has = (forProtein ? one.protein : one.kcal) / one.amount;
    return portionOf(line.role, line.slot, o, tidy(clamp(low + round(wanted / has - low, step), low, high)));
  });
};

/** The day with another food in one place. */
export const swapFood = (profile, day, slot, toId) => {
  const line = day.meals.flatMap((m) => m.lines).find((l) => l.slot === slot);
  const other = line && alternatives(profile, day, line).find((l) => l.id === toId);
  if (!other) return null;
  const meals = day.meals.map((m) => ({ ...m, lines: m.lines.map((l) => (l === line ? other : l)) }));
  return { from: line.id, day: { ...day, meals, ...dayTotals(meals) } };
};

/** Where a new plan starts. `sessionKcal` is what a logged workout day burned on average. */
export const firstState = (profile, sessionKcal = null) => ({
  fix: 0, // what the results say the need is above or below the formula, in kcal a day
  nudge: 0, // for one week: keeps the step from the week before small
  pace: 1, // how much of the chosen pace is asked for
  training: Math.round(profile.trainDays.length * (sessionKcal ? trainingKcal(sessionKcal) : usualSession(profile))), // kcal a week
  lowWeeks: 0, // weeks in a row with less food than needed
  rest: false, // eating as much as needed: the goal is reached, or a break
  out: [], // foods that were swapped away
});

/** The state after the user changed the settings: what was learned about the need stays. */
export const adjustState = (state, before, after) => {
  const fresh = firstState(after);
  const same = ['goal', 'pace', 'targetWeightKg'].every((k) => before[k] === after[k]);
  const sameWork = before.work === after.work;
  // Longer or shorter workouts need another guess.
  const sameTime = (before.sessionMinutes ?? null) === (after.sessionMinutes ?? null);
  const perDay = sameTime && before.trainDays.length ? state.training / before.trainDays.length : 0;
  return {
    ...state,
    nudge: 0,
    fix: sameWork ? state.fix : 0,
    pace: same ? state.pace : 1,
    rest: same && state.rest,
    lowWeeks: before.goal === after.goal ? state.lowWeeks : 0,
    training: perDay ? Math.round(perDay * after.trainDays.length) : fresh.training,
  };
};

// ---------------------------------------------------------------- after a week

const LONG_BREAK = 14;
const BREAK_AFTER = 10;
const MOST_CHANGE = 200;

/**
 * Looks back on a week and decides about the next one.
 * week: as saved; eaten: [{ date, kcal, protein }] a day since the plan began
 * workouts: [{ date, kcal }] of this week; weights: [{ date, kg }] since the plan began
 * checkIn: { hunger, energy: low|ok|high, follow: easy|ok|hard }
 */
export const reviewWeek = ({ profile, week, eaten = [], workouts = [], weights = [], checkIn = {}, today }) => {
  const { state, energy } = week;
  const startDate = [addDays(week.endDate, 1), today].sort().at(-1);
  const longBreak = daysBetween(addDays(week.endDate, 1), startDate) >= LONG_BREAK;
  const notes = [];
  const next = { ...state, rest: false, nudge: 0 };

  // --- what was eaten. A day with little in it was probably not written down in full.
  const full = eaten.filter((d) => d.date <= today && d.kcal >= energy.kcal * 0.6);
  const inWeek = full.filter((d) => d.date >= week.startDate && d.date <= week.endDate);
  const logged = inWeek.length;
  const kcal = logged ? Math.round(average(inWeek.map((d) => d.kcal))) : null;
  const protein = logged ? Math.round(average(inWeek.map((d) => d.protein))) : null;
  const enough = logged >= 4;
  const over = enough && kcal > energy.kcal * 1.1;
  const under = enough && kcal < energy.kcal * 0.88;

  // --- what was trained
  const trained = new Set(workouts.map((w) => w.date)).size;
  const burned = Math.round(workouts.reduce((sum, w) => sum + w.kcal, 0));
  const planned = profile.trainDays.length;
  const usual = firstState(profile, trained ? burned / trained : null).training;
  // Halfway between the plan and what was done: one week says little about the next.
  next.training = Math.round((usual + trainingKcal(burned)) / 2);
  if (planned && trained < planned) notes.push('trainedLess');
  else if (trained > planned) notes.push('trainedMore');

  // --- what the weight did, and what that says about the need
  const { latest, percent } = weightTrend(weights, today);
  const kg = latest ?? profile.weightKg;
  const now = { ...profile, weightKg: kg };
  const wanted = energy.kcal - energy.need; // kcal a day this week should have been above or below the need
  const got = percent === null ? null : (percent / 100) * kg * DAILY;
  let gapInLog = false;
  if (got !== null) {
    const window = full.filter((d) => daysBetween(d.date, today) <= 28);
    let learned = null;
    if (window.length >= 10) {
      const seen = average(window.map((d) => d.kcal)) - got;
      // Nobody lives on so little: some food is missing from the log.
      gapInLog = seen < energy.resting * 1.1;
      if (!gapInLog) learned = (seen - energy.need) * 0.5;
    } else if (checkIn.follow !== 'hard' && !over) learned = (wanted - got) * 0.3;
    if (learned !== null) next.fix = Math.round(clamp(state.fix + clamp(learned, -150, 150), energy.need * -0.2, energy.need * 0.2));
  }
  if (gapInLog) notes.push('gapInLog');

  // --- how it felt
  const signs = [checkIn.hunger === 'high', checkIn.energy === 'low', checkIn.follow === 'hard'].filter(Boolean).length;
  const losing = profile.goal === 'lose_fat';
  const bmi = bmiOf(kg, profile.heightCm);
  const thin = losing && !profile.targetWeightKg && bmi < 20;
  const reached = thin || (Boolean(latest && profile.targetWeightKg) && profile.goal !== 'maintain'
    && (losing ? latest <= profile.targetWeightKg : latest >= profile.targetWeightKg));
  const tooFast = percent !== null && (losing ? percent < -1 : profile.goal === 'maintain' && percent < -0.5);
  const lowWeeks = losing && !state.rest ? state.lowWeeks + 1 : 0;

  let decision = null;
  next.lowWeeks = lowWeeks;
  if (reached) {
    decision = 'reached';
    next.rest = true;
    next.lowWeeks = 0;
  } else if (longBreak) {
    decision = 'return';
    next.lowWeeks = 0;
  } else if (losing && state.rest) {
    decision = 'resume';
  } else if (losing && lowWeeks >= BREAK_AFTER) {
    decision = 'break';
    next.rest = true;
    next.lowWeeks = 0;
  } else if (tooFast) {
    notes.push('tooFast');
    next.pace = tidyPace(state.pace * 0.85);
  } else if (losing && signs >= 2) {
    decision = 'ease';
    next.pace = tidyPace(state.pace * 0.7);
  } else if (losing && over) {
    decision = 'closer';
    // Halfway between the plan and what was really eaten: a step that can be kept.
    const fullGap = Math.max(1, -wanted / state.pace);
    next.pace = tidyPace(Math.min(state.pace, (energy.need - (energy.kcal + kcal) / 2) / fullGap));
  } else if (enough && !over && !signs && state.pace < 1) {
    next.pace = tidyPace(state.pace + 0.15);
  }

  let after = energyFor(now, next);
  // Small steps, except where the week is a different kind of week.
  if (!['reached', 'return', 'break', 'resume'].includes(decision)) {
    const step = after.kcal - energy.kcal;
    const most = clamp(step, -MOST_CHANGE, MOST_CHANGE);
    // Someone who is worn out, or losing too fast, never gets less.
    const kept = decision === 'ease' || tooFast ? Math.max(most, 0) : gapInLog ? Math.max(most, -50) : most;
    if (kept !== step) {
      next.nudge = kept - step;
      after = energyFor(now, next);
    }
  }
  const change = after.kcal - energy.kcal;
  if (!decision) decision = change >= 40 ? 'more' : change <= -40 ? 'less' : 'steady';
  if (decision === 'ease' && change < 40) decision = 'steady';

  // --- what to say about it
  if (percent === null) notes.push('weighMore');
  else if (!reached && !tooFast) {
    const aim = (wanted / DAILY / kg) * 100;
    if (Math.abs(percent - aim) <= 0.25) notes.push('onPace');
    else if (losing && percent > aim) notes.push(over ? 'overPlan' : 'slowerLoss');
    else if (profile.goal === 'build_muscle') notes.push(percent < aim ? 'slowerGain' : 'fasterGain');
  }
  if (!enough) notes.push('logMore');
  if (under) notes.push('ateLess');
  if (enough && protein < week.protein * 0.8) notes.push('moreProtein');
  if (checkIn.hunger === 'high') notes.push('hungry');
  if (bmi < 18.5 && profile.goal !== 'build_muscle') notes.push('underweight');

  return {
    startDate,
    state: next,
    review: {
      decision, notes, logged, kcal, kcalTarget: energy.kcal, protein, proteinTarget: week.protein,
      trained, trainPlanned: planned, burned,
      weightKg: latest, weightPercent: percent,
      kcalNext: after.kcal, change,
    },
  };
};

const tidyPace = (n) => Math.round(clamp(n, 0.3, 1) * 100) / 100;
