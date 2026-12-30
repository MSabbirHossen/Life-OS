import { useCallback, useEffect, useRef, useState } from 'react';
import api, { getLocalCache, setLocalCache } from '../utils/api';
import { getFormattedDate } from '../utils/dateHelpers';
import { isLoadFailure } from '../utils/loadError';
import { isPrayed } from '../utils/prayerLog';
import { useSyncRefresh } from './useSyncRefresh';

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
    ? PRAYERS.filter((p) => isPrayed(map[p])).length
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
  const [failed, setFailed] = useState(false);
  const latest = useRef(endDate);

  const load = useCallback(async () => {
    latest.current = endDate;
    let anyFailed = false;
    const result = await Promise.all(
      weekDates(endDate).map((d) =>
        api
          .get(`/dashboard/summary?date=${d}`)
          .then((res) => {
            setLocalCache(`/dashboard/summary?date=${d}`, res.data);
            return toDay(d, res.data);
          })
          .catch((err) => {
            if (isLoadFailure(err)) anyFailed = true;
            return toDay(d, getLocalCache(`/dashboard/summary?date=${d}`)?.data);
          })
      )
    );
    // Ignore an answer for a week the user has already left.
    if (latest.current !== endDate) return;
    setDays(result);
    setFailed(anyFailed);
    setLoading(false);
  }, [endDate]);

  useEffect(() => {
    setDays(weekDates(endDate).map((d) => toDay(d, getLocalCache(`/dashboard/summary?date=${d}`)?.data)));
    setLoading(true);
    load();
  }, [endDate, load]);
  useSyncRefresh(load);

  return { days, loading, failed, reload: load };
};
