// The client keeps the same sums in client/src/utils/fasting.js.

// How long a fast was and how it went.
export const fastResult = ({ startTime, endTime, targetHours }) => {
  const seconds = Math.max(0, Math.floor((new Date(endTime) - new Date(startTime)) / 1000));
  const percentCompleted = Math.round((seconds / Math.max(1, (Number(targetHours) || 16) * 3600)) * 100);
  const actualHours = Math.round((seconds / 3600) * 10) / 10;
  if (percentCompleted >= 80) return { actualHours, percentCompleted, status: 'completed', statusLabel: 'Completed IF (80%+)' };
  if (percentCompleted >= 20) return { actualHours, percentCompleted, status: 'partial', statusLabel: 'Partial Fast (20%–80%)' };
  return { actualHours, percentCompleted, status: 'early_ended', statusLabel: 'Early Ended (<20%)' };
};

// Days in a row with a finished fast, counted back from the latest one.
export const fastStreak = (history) => {
  const dates = [...new Set(history.filter((f) => f.status === 'completed' && f.date).map((f) => f.date))].sort().reverse();
  let streak = dates.length ? 1 : 0;
  while (streak < dates.length && Date.parse(dates[streak - 1]) - Date.parse(dates[streak]) === 86400000) streak += 1;
  return { streak, lastCompletedDate: dates[0] || null };
};
