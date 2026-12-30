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

// How many days' worth a goal's habits have been done. A day counts in full when
// every linked habit due that day was done, and in part otherwise. Weekly habits
// have no set day, so they only count on the days they were done. `logs` are
// the completed logs of those habits.
export const goalDays = (habits, logs) => {
  const byDate = new Map();
  for (const { date, habitId } of logs) byDate.set(date, (byDate.get(date) || new Set()).add(String(habitId)));

  let days = 0;
  for (const [date, done] of byDate) {
    const due = habits.filter((habit) => {
      if (done.has(String(habit._id))) return true;
      if (habit.archived || (habit.createdAt && new Date(habit.createdAt).toISOString().slice(0, 10) > date)) return false;
      const frequency = (habit.targetFrequency || 'daily').toLowerCase();
      if (frequency === 'weekly') return false;
      return frequency !== 'custom' || !habit.customDays?.length || habit.customDays.includes(DAY_CODES[dayOfWeek(date)]);
    }).length;
    if (due) days += done.size / due;
  }
  return Math.round(days * 10) / 10;
};
