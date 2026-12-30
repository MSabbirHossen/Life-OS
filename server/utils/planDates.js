import { daysBetween } from './workoutPlanner.js';

export const isDate = (text) => typeof text === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(text) && !Number.isNaN(Date.parse(text));

/** The user's own date. It can only be a day away from the server's. */
export const todayFrom = (value) => {
  const here = new Date().toISOString().slice(0, 10);
  return isDate(value) && Math.abs(daysBetween(here, value)) <= 1 ? value : here;
};
