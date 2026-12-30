import { isPlanned } from './habits.js';

// What the goals page says about a goal. Dates are YYYY-MM-DD strings.

const dayNumber = (str) => {
  const [y, m, d] = str.slice(0, 10).split('-').map(Number);
  return Date.UTC(y, m - 1, d) / 86400000;
};

export const isReached = (goal) => (goal.progressPercent || 0) >= 100;

// The nearest finish date first; goals without one come last.
export const byFinishDate = (a, b) => (a.targetDate || '9999').localeCompare(b.targetDate || '9999');

// How many days a week the habits need to be done from now on to finish in time.
// 'late': the date has passed. 'short': fewer days are left than are still to do.
export const goalPace = (goal, today) => {
  if (!goal.targetDate || !goal.linkedHabitIds?.length || isReached(goal)) return null;
  const toDo = (goal.targetCompletions || 30) - (goal.totalCompletedCount || 0);
  const daysLeft = dayNumber(goal.targetDate) - dayNumber(today) + 1;
  if (daysLeft <= 0) return { kind: 'late' };
  if (toDo > daysLeft) return { kind: 'short' };
  return { kind: 'week', days: Math.max(1, Math.ceil((toDo * 7) / Math.max(7, daysLeft))) };
};

// The goal's habits with what matters today. A habit that isn't due today is
// only counted when it was done anyway.
export const goalHabits = (goal, habits, today) => {
  const known = new Map(habits.map((h) => [String(h._id), h]));
  const doneIds = goal.todayCompletedHabitIds || [];
  return (goal.linkedHabitIds || [])
    .map((h) => {
      const id = String(h._id || h);
      const habit = known.get(id) || (h._id ? h : null);
      return habit && { id, name: habit.name, done: doneIds.includes(id), due: isPlanned(habit, today) };
    })
    .filter(Boolean);
};
