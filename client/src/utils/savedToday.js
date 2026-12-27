// The last Today page, kept on the phone so the app opens with it instead of an
// empty screen while the server answers. One page, for one account, removed on
// sign-out. No browser imports, so it can be tested with node --test.
export const SAVED_TODAY_KEY = 'lifeos_saved_today';

const idOf = (user) => user?._id || user?.id || null;

const dayBefore = (date) => {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d - 1)).toISOString().slice(0, 10);
};

// On a new day nothing is logged yet: only what still holds is kept (goals,
// habits, a streak that is still going, this month's spending).
export const startNewDay = (saved, date) => {
  const { userGoals, summary = {} } = saved.data;
  const { streak, finance, habits, calories } = summary;
  const streakGoesOn = saved.date === dayBefore(date) && streak?.isSecuredToday;
  const sameMonth = saved.date.slice(0, 7) === date.slice(0, 7);
  return {
    date,
    data: {
      date,
      userGoals,
      summary: {
        streak: { currentStreak: streakGoesOn ? streak.currentStreak : 0, isSecuredToday: false },
        calories: { goal: calories?.goal },
        finance: { currency: finance?.currency, expensesToday: 0, expensesMonth: sameMonth ? finance?.expensesMonth : 0 },
        habits: { activeCount: habits?.activeCount },
      },
    },
    fast: null,
    fastSummary: saved.fastSummary,
  };
};

export const readSavedToday = (storage, user, date) => {
  try {
    const saved = JSON.parse(storage.getItem(SAVED_TODAY_KEY));
    if (!saved?.data || !idOf(user) || saved.user !== idOf(user) || saved.date > date) return null;
    return saved.date === date ? saved : startNewDay(saved, date);
  } catch {
    return null;
  }
};

export const saveToday = (storage, user, { date, data, fast = null, fastSummary = null }) => {
  try {
    // Signed out, or in as someone else, while it was loading.
    if (!idOf(user) || idOf(JSON.parse(storage.getItem('lifeos_user'))) !== idOf(user)) return;
    storage.setItem(SAVED_TODAY_KEY, JSON.stringify({ user: idOf(user), date, data, fast, fastSummary }));
  } catch {
    // Storage is full or off: the app opens with the loading screen, as before.
  }
};

export const clearSavedToday = (storage) => {
  try {
    storage.removeItem(SAVED_TODAY_KEY);
  } catch {
    // Nothing was saved.
  }
};
