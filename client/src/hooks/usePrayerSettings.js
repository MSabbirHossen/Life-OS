import { useCallback, useEffect, useState } from 'react';
import { PREFERENCES_APPLIED, notePreference } from '../utils/preferences';
import { PRAYER_CHANGED, loadPrayerSettings, savePrayerSettings } from '../utils/prayerTimes';

// The prayer settings and a function to change them. The city and the way of
// calculating follow the account; notifications belong to this device. Every user of
// the hook, and the app's notifications and widget, follow a change.
export const usePrayerSettings = () => {
  const [settings, setSettings] = useState(() => loadPrayerSettings(localStorage));

  useEffect(() => {
    const reload = () => setSettings(loadPrayerSettings(localStorage));
    window.addEventListener(PRAYER_CHANGED, reload);
    window.addEventListener(PREFERENCES_APPLIED, reload);
    return () => {
      window.removeEventListener(PRAYER_CHANGED, reload);
      window.removeEventListener(PREFERENCES_APPLIED, reload);
    };
  }, []);

  const change = useCallback((patch) => {
    savePrayerSettings(localStorage, { ...loadPrayerSettings(localStorage), ...patch });
    window.dispatchEvent(new Event(PRAYER_CHANGED));
    if (['city', 'method', 'asr'].some((key) => key in patch)) notePreference('prayer');
  }, []);

  return [settings, change];
};
