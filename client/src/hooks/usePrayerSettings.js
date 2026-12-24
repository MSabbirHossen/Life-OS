import { useCallback, useEffect, useState } from 'react';
import { PRAYER_CHANGED, loadPrayerSettings, savePrayerSettings } from '../utils/prayerTimes';

// This device's prayer settings and a function to change them. Every user of
// the hook, and the app's notifications and widget, follow a change.
export const usePrayerSettings = () => {
  const [settings, setSettings] = useState(() => loadPrayerSettings(localStorage));

  useEffect(() => {
    const reload = () => setSettings(loadPrayerSettings(localStorage));
    window.addEventListener(PRAYER_CHANGED, reload);
    return () => window.removeEventListener(PRAYER_CHANGED, reload);
  }, []);

  const change = useCallback((patch) => {
    savePrayerSettings(localStorage, { ...loadPrayerSettings(localStorage), ...patch });
    window.dispatchEvent(new Event(PRAYER_CHANGED));
  }, []);

  return [settings, change];
};
