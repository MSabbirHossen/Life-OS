import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import api, { getLocalCache, setLocalCache } from '../utils/api';
import { isLoadFailure } from '../utils/loadError';
import { CALENDAR_CHANGED } from '../utils/eventReminders';

const NONE = [];

// The signed-in user's events between two days. Repeating events come once;
// utils/calendar works out the days they fall on.
export const useCalendarEvents = (from, to) => {
  const { user } = useAuth();
  const userId = user?._id || user?.id || null;
  const url = `/calendar/events?from=${from}&to=${to}`;
  const key = `${userId}:${url}`;
  const [loaded, setLoaded] = useState({ key: null, events: NONE });
  const [failed, setFailed] = useState(false);
  const latest = useRef(key);

  const reload = useCallback(async () => {
    latest.current = key;
    if (!userId) return;
    try {
      const { data } = await api.get(url);
      const events = Array.isArray(data) ? data : NONE;
      setLocalCache(key, events);
      // Ignore an answer for a month the user has already left.
      if (latest.current !== key) return;
      setLoaded({ key, events });
      setFailed(false);
    } catch (err) {
      console.error('Failed to load calendar events', err);
      if (latest.current === key) setFailed(isLoadFailure(err));
    }
  }, [key, url, userId]);

  useEffect(() => {
    reload();
    window.addEventListener('focus', reload);
    window.addEventListener(CALENDAR_CHANGED, reload);
    return () => {
      window.removeEventListener('focus', reload);
      window.removeEventListener(CALENDAR_CHANGED, reload);
    };
  }, [reload]);

  const ready = loaded.key === key;
  return {
    events: ready ? loaded.events : (userId && getLocalCache(key)?.data) || NONE,
    loading: Boolean(userId) && !ready && !failed && !getLocalCache(key),
    failed,
    reload,
  };
};
