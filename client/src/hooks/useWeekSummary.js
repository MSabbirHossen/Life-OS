import { useEffect, useState } from 'react';
import api, { getLocalCache, setLocalCache } from '../utils/api';
import { getFormattedDate } from '../utils/dateHelpers';

// The 7 dates ending on `endDate` (YYYY-MM-DD), oldest first.
export const weekDates = (endDate) => {
  const end = new Date(`${endDate}T12:00:00`);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(end);
    d.setDate(end.getDate() - (6 - i));
    return getFormattedDate(d);
  });
};

const PRAYERS = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];

// One day's dashboard summary reduced to the numbers Insights charts.
const toDay = (date, payload) => {
  const s = payload?.summary || {};
  const map = s.salah?.prayerMap;
  const prayers = map
    ? PRAYERS.filter((p) => map[p] && map[p] !== 'pending' && map[p] !== 'missed').length
    : s.salah?.completedCount || 0;
  return {
    date,
    hasData: Boolean(payload),
    prayers,
    habitsDone: s.habits?.completedTodayCount || 0,
    habitsActive: s.habits?.plannedCount ?? s.habits?.activeCount ?? 0,
    focusMinutes: s.time?.totalMinutes || 0,
    studyMinutes: s.study?.totalMinutes || 0,
    spent: s.finance?.expensesToday || 0,
    currency: s.finance?.currency,
    kcalIn: s.calories?.intake ?? s.calories?.consumed ?? 0,
    kcalBurned: s.fitness?.caloriesBurned ?? s.calories?.burned ?? 0,
    streak: s.streak?.currentStreak || 0,
  };
};

// Loads the dashboard summary for each of the 7 days ending on `endDate`,
// showing cached days at once and refreshing them in the background.
export const useWeekSummary = (endDate) => {
  const [days, setDays] = useState(() =>
    weekDates(endDate).map((d) => toDay(d, getLocalCache(`/dashboard/summary?date=${d}`)?.data))
  );
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const dates = weekDates(endDate);
    setDays(dates.map((d) => toDay(d, getLocalCache(`/dashboard/summary?date=${d}`)?.data)));
    setLoading(true);
    Promise.all(
      dates.map((d) =>
        api
          .get(`/dashboard/summary?date=${d}`)
          .then((res) => {
            setLocalCache(`/dashboard/summary?date=${d}`, res.data);
            return toDay(d, res.data);
          })
          .catch(() => toDay(d, getLocalCache(`/dashboard/summary?date=${d}`)?.data))
      )
    ).then((result) => {
      if (!cancelled) {
        setDays(result);
        setLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [endDate]);

  return { days, loading };
};
