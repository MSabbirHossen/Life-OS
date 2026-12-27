import { useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import api, { CHANGE_SAVED, clearApiCache } from '../utils/api';
import { CALENDAR_CHANGED } from '../utils/eventReminders';
import { fetchFastingData } from '../utils/fastingService';
import { PREFERENCES_APPLIED, PREFERENCE_CHANGED, markPreference, syncPreferences } from '../utils/preferences';
import { PRAYER_CHANGED } from '../utils/prayerTimes';
import { notifyStreakUpdate } from '../utils/streakEvents';
import { ACCOUNT_CHANGED, nextDelay, syncState } from '../utils/syncState';

// Keeps this device the same as the account's other devices. While the app is on
// screen it asks every few seconds whether anything changed (a single number;
// the API runs on serverless functions, which can't hold a connection open), and
// only then loads the data again. Renders nothing.
export const AccountSync = () => {
  const { user, loading, refreshUser } = useAuth();
  const userId = user?._id || user?.id || null;
  const refreshUserRef = useRef(refreshUser);
  useEffect(() => {
    refreshUserRef.current = refreshUser;
  });

  useEffect(() => {
    if (loading || !userId) return undefined;
    let stopped = false;
    let checking = false;
    let timer;
    let failures = 0;
    let missing = false;
    let lastTouch = Date.now();
    let lastRefresh = 0;
    let again;
    syncState.reset();

    const settings = async () => {
      try {
        const applied = await syncPreferences({ storage: localStorage, user: userId, api });
        if (stopped) return;
        window.dispatchEvent(new Event(PREFERENCES_APPLIED));
        if (applied.includes('prayer')) window.dispatchEvent(new Event(PRAYER_CHANGED));
      } catch (err) {
        // Offline: they are sent next time.
        console.warn('[Sync settings]:', err?.message);
      }
    };

    const refresh = () => {
      lastRefresh = Date.now();
      clearApiCache();
      refreshUserRef.current();
      settings();
      fetchFastingData();
      notifyStreakUpdate();
      window.dispatchEvent(new Event(CALENDAR_CHANGED));
      window.dispatchEvent(new Event(ACCOUNT_CHANGED));
    };

    const check = async () => {
      clearTimeout(timer);
      if (stopped || checking || document.visibilityState !== 'visible') return;
      checking = true;
      try {
        const { data } = await api.get('/sync', { timeout: 10000 });
        if (stopped) return;
        failures = 0;
        missing = false;
        if (syncState.seen(data?.revision)) refresh();
      } catch (err) {
        failures += 1;
        missing = err?.response?.status === 404;
      } finally {
        checking = false;
        if (!stopped) timer = setTimeout(check, nextDelay({ idleFor: Date.now() - lastTouch, failures, missing }));
      }
    };

    // Something was changed here while newer data was loading: that data may be
    // from just before the change, so load it once more.
    const onSaved = () => {
      if (Date.now() - lastRefresh > 3000) return;
      clearTimeout(again);
      again = setTimeout(refresh, 500);
    };
    const onPreference = ({ detail }) => {
      markPreference(localStorage, userId, detail);
      settings();
    };
    const onTouch = () => {
      const wasIdle = nextDelay({ idleFor: Date.now() - lastTouch }) !== nextDelay({});
      lastTouch = Date.now();
      if (wasIdle) check();
    };
    // Back online or back on screen. Settings chosen offline are sent now.
    const onReturn = () => {
      if (document.visibilityState !== 'visible') return;
      if (failures) settings();
      check();
    };

    settings();
    check();
    window.addEventListener(CHANGE_SAVED, onSaved);
    window.addEventListener(PREFERENCE_CHANGED, onPreference);
    window.addEventListener('pointerdown', onTouch);
    window.addEventListener('keydown', onTouch);
    window.addEventListener('focus', onReturn);
    window.addEventListener('online', onReturn);
    document.addEventListener('visibilitychange', onReturn);
    return () => {
      stopped = true;
      clearTimeout(timer);
      clearTimeout(again);
      window.removeEventListener(CHANGE_SAVED, onSaved);
      window.removeEventListener(PREFERENCE_CHANGED, onPreference);
      window.removeEventListener('pointerdown', onTouch);
      window.removeEventListener('keydown', onTouch);
      window.removeEventListener('focus', onReturn);
      window.removeEventListener('online', onReturn);
      document.removeEventListener('visibilitychange', onReturn);
    };
  }, [userId, loading]);

  return null;
};

export default AccountSync;
