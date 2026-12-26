import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { showWarningToast } from '../utils/alerts';
import api from '../utils/api';
import { addDays } from '../utils/calendar';
import { getFormattedDate } from '../utils/dateHelpers';
import { CALENDAR_CHANGED, DAYS_AHEAD } from '../utils/eventReminders';
import { verseAlarms } from '../utils/nativeVerses';
import { deviceNotifications, platform } from '../utils/notifications';
import { syncPhone } from '../utils/phoneSync';
import { isNativeApp } from '../utils/platform';
import { LOGGED_KEY, PRAYER_LOGGED, saveLogged } from '../utils/prayerLog';
import { PRAYER_CHANGED, PRAYER_KEY, asksPrayers, cityFor, dateIn, loadPrayerSettings } from '../utils/prayerTimes';
import { REMINDERS_CHANGED, STORAGE_KEY, askOnce, pathForReminder, syncReminders } from '../utils/reminders';
import { VERSES_CHANGED, VERSES_KEY } from '../utils/verses';
import { updateWidget } from '../utils/widget';

const ignore = () => {};

// Keeps this device's reminders, prayer notifications and widget current. Renders
// nothing; mount it inside the router, and only when `canNotify`.
export const NotificationSync = () => {
  const navigate = useNavigate();
  const { t, language, isRTL } = useLanguage();
  const { user, loading } = useAuth();
  const userId = user?._id || user?.id || null;

  // Reminders: keep the schedule and its language current. The phone apps ask for
  // permission once; browsers only let a page ask after a click (in Settings).
  useEffect(() => {
    const sync = () =>
      syncReminders(deviceNotifications, localStorage, t)
        .catch((err) => console.error('[Reminders]:', err?.code, err?.message));
    // Changed in another tab.
    const onStorage = ({ key }) => key === STORAGE_KEY && sync();
    (isNativeApp ? askOnce(deviceNotifications, localStorage).catch(ignore) : Promise.resolve())
      .then(sync)
      // Just allowed: the verses can be scheduled now.
      .then(() => window.dispatchEvent(new Event(VERSES_CHANGED)));
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [t]);

  // Calendar reminders, prayer and verse notifications and the widget: match the device to
  // the app on opening, on return (events may have been added elsewhere) and
  // after every change here.
  useEffect(() => {
    if (loading) return undefined;
    let events = null;
    const sync = async (reload, remind = false) => {
      if (reload) {
        try {
          const today = getFormattedDate();
          events = userId ? (await api.get(`/calendar/events?from=${today}&to=${addDays(today, DAYS_AHEAD)}`)).data : [];
        } catch (err) {
          // Offline: the reminders already set stay.
          console.error('[Calendar reminders]:', err?.code, err?.message);
        }
        // Prayers recorded elsewhere need no question here.
        const prayer = loadPrayerSettings(localStorage);
        if (userId && asksPrayers(prayer)) {
          try {
            const date = dateIn(new Date(), cityFor(prayer.city).timeZone);
            saveLogged(localStorage, date, (await api.get(`/islamic/salah?date=${date}`)).data);
          } catch (err) {
            console.error('[Prayer log]:', err?.code, err?.message);
          }
        }
      }
      if (remind) await deviceNotifications.requestPermissions().catch(ignore);
      const allowed = await syncPhone({
        plugin: deviceNotifications,
        platform,
        storage: localStorage,
        events,
        today: getFormattedDate(),
        language,
        rtl: isRTL,
        t,
        updateWidget: isNativeApp ? updateWidget : null,
        verseAlarms,
        onError: (part, err) => console.error(`[Phone sync: ${part}]:`, err?.code, err?.message),
      });
      if (remind && !allowed) showWarningToast(t(isNativeApp ? 'reminders.blocked' : 'reminders.blockedWeb'));
    };
    const onEvents = ({ detail }) => sync(true, detail?.remind);
    const onSettings = () => sync(false);
    // Changed in another tab.
    const onStorage = ({ key }) => [PRAYER_KEY, LOGGED_KEY, VERSES_KEY].includes(key) && sync(false);
    const onVisible = () => document.visibilityState === 'visible' && sync(true);
    sync(true);
    window.addEventListener(CALENDAR_CHANGED, onEvents);
    window.addEventListener(PRAYER_CHANGED, onSettings);
    window.addEventListener(PRAYER_LOGGED, onSettings);
    window.addEventListener(VERSES_CHANGED, onSettings);
    window.addEventListener(REMINDERS_CHANGED, onSettings);
    window.addEventListener('storage', onStorage);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.removeEventListener(CALENDAR_CHANGED, onEvents);
      window.removeEventListener(PRAYER_CHANGED, onSettings);
      window.removeEventListener(PRAYER_LOGGED, onSettings);
      window.removeEventListener(VERSES_CHANGED, onSettings);
      window.removeEventListener(REMINDERS_CHANGED, onSettings);
      window.removeEventListener('storage', onStorage);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [userId, loading, language, isRTL, t]);

  // A tapped reminder opens the page it is about. Listen only once: the tap that
  // starts the app is told to the first listener, and is lost if that one is
  // replaced while the first page opens.
  const navigateRef = useRef(navigate);
  useEffect(() => {
    navigateRef.current = navigate;
  }, [navigate]);
  useEffect(() => {
    let handle;
    let cancelled = false;
    deviceNotifications.addListener('localNotificationActionPerformed', (event) => navigateRef.current(pathForReminder(event)))
      .then((h) => {
        handle = h;
        if (cancelled) h.remove();
      })
      .catch(ignore);
    return () => {
      cancelled = true;
      handle?.remove();
    };
  }, []);

  return null;
};

export default NotificationSync;
