// What the planner's screens share.

/** Puts values into a text: fill('{a} of {b}', { a: 1, b: 3 }). */
export const fill = (text, values) => text.replace(/\{(\w+)\}/g, (whole, key) => values[key] ?? whole);

/** 'fullB' -> 'full', the key of its name in the dictionaries. */
export const dayTypeKey = (type) => type.replace(/[A-C]$/, '');

/** 'lower back' -> 'lowerBack', 'pull-up bar' -> 'pullUpBar'. */
export const camel = (words) => words.replace(/[ -](\w)/g, (_, c) => c.toUpperCase());

/** The week that has `today` in it, otherwise the last one. */
export const currentWeekOf = (weeks, today) => weekWith(weeks, today) ?? weeks.at(-1) ?? null;

export const weekWith = (weeks, date) => weeks.findLast((w) => w.startDate <= date && date <= w.endDate) ?? null;

/** The day to train next: today's, one that was missed, or the next one. */
export const nextDayOf = (week, today) => {
  const open = week.days.filter((d) => d.status === 'planned');
  return open.find((d) => d.date === today) ?? open.find((d) => d.date > today) ?? open.at(-1) ?? null;
};

/** What stands between two amounts. In Arabic a middle dot looks like a zero (٠). */
export const between = (language) => (language === 'ar' ? '، ' : ' · ');

export const isWeekOver = (week, today) => today >= week.endDate || week.days.every((d) => d.status !== 'planned');

/** What the form of a workout starts with: the plan, or what was saved before. */
export const startResults = (day) =>
  Object.fromEntries(
    day.exercises.map((line) => {
      const { result } = line;
      if (line.kind !== 'strength') return [line.slot, { done: result?.done ?? true, minutes: result?.minutes ?? line.minutes }];
      const planned = Array(line.sets).fill(line.reps);
      return [
        line.slot,
        {
          done: result?.done ?? true,
          reps: result?.reps?.length ? [...result.reps, ...planned.slice(result.reps.length).map(() => 0)] : planned,
          weightKg: result?.weightKg ?? line.weightKg ?? null,
          effort: result?.effort ?? 'right',
        },
      ];
    })
  );

const DRAFT = 'lifeos_planner_draft';
/** A workout takes an hour: what was typed must outlive a closed app. */
export const draftOf = (key) => {
  try {
    const saved = JSON.parse(localStorage.getItem(DRAFT));
    return saved?.key === key ? saved.results : null;
  } catch {
    return null;
  }
};
export const saveDraft = (key, results) => {
  try {
    if (results) localStorage.setItem(DRAFT, JSON.stringify({ key, results }));
    else localStorage.removeItem(DRAFT);
  } catch {
    // Private windows may not allow it.
  }
};

/** Whether a check-in is due. With meals, both weeks end on their last day, so both next ones start together. */
export const isPlanDue = ({ workout, diet }, today) => {
  const [training, food] = [workout.weeks.at(-1), diet.weeks.at(-1)];
  if (!food) return Boolean(training) && isWeekOver(training, today);
  return today >= food.endDate || Boolean(training && today >= training.endDate);
};

/** Why someone gets no meal plan ('medical', 'young', 'old'), or null. The server checks it again. */
export const whyNoMeals = ({ medical, age, goal }) => {
  if (medical) return 'medical';
  // The form takes nobody under 16: a smaller number is an age that is still being typed.
  if (Number(age) >= 16 && Number(age) < 18) return 'young';
  return Number(age) >= 65 && goal === 'lose_fat' ? 'old' : null;
};

/** The days of a week with their workout and their meals: [{ date, workout, food, mealWeek }]. */
export const daysOfWeek = (week, mealWeeks) => {
  const days = new Map(week.days.map((d) => [d.date, { date: d.date, workout: d }]));
  for (const mealWeek of mealWeeks) {
    for (const food of mealWeek.days) {
      if (food.date < week.startDate || food.date > week.endDate) continue;
      days.set(food.date, { ...days.get(food.date), date: food.date, food, mealWeek });
    }
  }
  return [...days.values()].sort((a, b) => a.date.localeCompare(b.date));
};
