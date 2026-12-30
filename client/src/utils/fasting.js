// Plain sums about a fast, tested with node --test.
// The server keeps fastResult in server/utils/fasting.js.

export const fastResult = ({ startTime, endTime, targetHours }) => {
  const seconds = Math.max(0, Math.floor((new Date(endTime) - new Date(startTime)) / 1000));
  const percentCompleted = Math.round((seconds / Math.max(1, (Number(targetHours) || 16) * 3600)) * 100);
  const actualHours = Math.round((seconds / 3600) * 10) / 10;
  if (percentCompleted >= 80) return { actualHours, percentCompleted, status: 'completed', statusLabel: 'Completed IF (80%+)' };
  if (percentCompleted >= 20) return { actualHours, percentCompleted, status: 'partial', statusLabel: 'Partial Fast (20%–80%)' };
  return { actualHours, percentCompleted, status: 'early_ended', statusLabel: 'Early Ended (<20%)' };
};

// Half a day past the goal, the timer was most likely left running.
const EXTRA_HOURS = 12;

export const isTooLong = ({ startTime, endTime, targetHours }) =>
  new Date(endTime) - new Date(startTime) > ((Number(targetHours) || 16) + EXTRA_HOURS) * 3600000;

// When it would have ended by its goal: the first guess for the real end.
export const goalEnd = ({ startTime, targetHours }) => new Date(new Date(startTime).getTime() + (Number(targetHours) || 16) * 3600000);

// A fast ends after it starts, and not in the future.
export const isValidEnd = (startTime, endTime, now = new Date()) => {
  const end = new Date(endTime).getTime();
  return end > new Date(startTime).getTime() && end <= new Date(now).getTime();
};
