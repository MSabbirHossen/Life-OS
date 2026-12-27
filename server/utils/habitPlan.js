// Which days a habit is due. Weeks run Sunday to Saturday.
// The client keeps the same rules in client/src/utils/habits.js.

const DAY_CODES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const dayOfWeek = (date) => new Date(`${date}T00:00:00Z`).getUTCDay();

// First and last day of the week a YYYY-MM-DD date falls in.
export const weekRange = (date) => {
  const day = dayOfWeek(date);
  const shift = (n) => {
    const d = new Date(`${date}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().split('T')[0];
  };
  return { from: shift(-day), to: shift(6 - day) };
};

// How many habits count for a day: those due, plus any done anyway.
// `weekLogs` are the completed logs of that week.
export const countPlanned = (habits, weekLogs, date) =>
  habits.filter((habit) => {
    const doneDates = weekLogs.filter((l) => String(l.habitId) === String(habit._id)).map((l) => l.date);
    if (doneDates.includes(date)) return true;
    const frequency = (habit.targetFrequency || 'daily').toLowerCase();
    if (frequency === 'custom') return !habit.customDays?.length || habit.customDays.includes(DAY_CODES[dayOfWeek(date)]);
    if (frequency === 'weekly') return doneDates.length === 0;
    return true;
  }).length;
