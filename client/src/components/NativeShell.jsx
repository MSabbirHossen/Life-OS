import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { App as CapacitorApp } from '@capacitor/app';
import { Keyboard } from '@capacitor/keyboard';
import { SplashScreen } from '@capacitor/splash-screen';
import { SystemBars } from '@capacitor/core';
import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import api from '../utils/api';
import { showWarningToast } from '../utils/alerts';
import { addDays } from '../utils/calendar';
import { getFormattedDate } from '../utils/dateHelpers';
import { CALENDAR_CHANGED, DAYS_AHEAD, syncEventReminders } from '../utils/eventReminders';
import { decideBackAction, runTopBackHandler, systemBarStyleForTheme } from '../utils/nativeBack';
import { eventLimit, phoneNotifications } from '../utils/notifications';
import { askOnce, pathForReminder, syncReminders } from '../utils/reminders';

const ignore = () => {};

// Behaviour of the phone apps. Renders nothing; mount it inside the router, and only
// when running in the native app.
export const NativeShell = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { effectiveTheme } = useTheme();
  const { t, language } = useLanguage();
  const { user, loading } = useAuth();
  const userId = user?._id || user?.id || null;

  // The app has rendered: remove the launch splash.
  useEffect(() => {
    SplashScreen.hide().catch(ignore);
  }, []);

  // Status and navigation bar icons follow the app theme.
  useEffect(() => {
    SystemBars.setStyle({ style: systemBarStyleForTheme(effectiveTheme) }).catch(ignore);
  }, [effectiveTheme]);

  // Hardware / gesture back (Android; iOS swipes back in CapacitorView.swift).
  useEffect(() => {
    let handle;
    let cancelled = false;
    CapacitorApp.addListener('backButton', ({ canGoBack }) => {
      if (runTopBackHandler()) return;
      const action = decideBackAction({ pathname: window.location.pathname, canGoBack });
      if (action === 'back') window.history.back();
      else if (action === 'home') navigate('/dashboard', { replace: true });
      else CapacitorApp.minimizeApp().catch(ignore);
    })
      .then((h) => {
        handle = h;
        if (cancelled) h.remove();
      })
      .catch(ignore);
    return () => {
      cancelled = true;
      handle?.remove();
    };
  }, [navigate]);

  // Reminders: ask once, then keep the phone's schedule and its language current.
  useEffect(() => {
    askOnce(phoneNotifications, localStorage)
      .then(() => syncReminders(phoneNotifications, localStorage, t))
      .catch((err) => console.error('[Reminders]:', err?.code, err?.message));
  }, [t]);

  // Calendar reminders: match the phone to the calendar on opening, on return
  // (events may have been added on the web) and after every change here.
  useEffect(() => {
    if (loading) return undefined;
    const sync = async ({ detail } = {}) => {
      try {
        let events = [];
        if (userId) {
          const today = getFormattedDate();
          events = (await api.get(`/calendar/events?from=${today}&to=${addDays(today, DAYS_AHEAD)}`)).data;
        }
        if (detail?.remind) await phoneNotifications.requestPermissions();
        const allowed = await syncEventReminders(phoneNotifications, events, language, t, eventLimit);
        if (detail?.remind && !allowed) showWarningToast(t('reminders.blocked'));
      } catch (err) {
        // Offline: the reminders already on the phone stay.
        console.error('[Calendar reminders]:', err?.code, err?.message);
      }
    };
    const onVisible = () => document.visibilityState === 'visible' && sync();
    sync();
    window.addEventListener(CALENDAR_CHANGED, sync);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.removeEventListener(CALENDAR_CHANGED, sync);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [userId, loading, language, t]);

  // A tapped reminder opens the page it is about.
  useEffect(() => {
    let handle;
    let cancelled = false;
    phoneNotifications.addListener('localNotificationActionPerformed', (event) => navigate(pathForReminder(event)))
      .then((h) => {
        handle = h;
        if (cancelled) h.remove();
      })
      .catch(ignore);
    return () => {
      cancelled = true;
      handle?.remove();
    };
  }, [navigate]);

  // Keyboard: hide the tab bar while typing and keep the focused field visible.
  useEffect(() => {
    const root = document.documentElement;
    const handles = [];
    let cancelled = false;
    const add = (event, fn) =>
      Keyboard.addListener(event, fn)
        .then((h) => (cancelled ? h.remove() : handles.push(h)))
        .catch(ignore);

    add('keyboardWillShow', () => root.classList.add('keyboard-open'));
    add('keyboardDidShow', () => {
      // Wait for the WebView to finish resizing before scrolling.
      setTimeout(() => {
        const el = document.activeElement;
        if (el && el !== document.body && typeof el.scrollIntoView === 'function') {
          el.scrollIntoView({ block: 'center', behavior: 'smooth' });
        }
      }, 150);
    });
    add('keyboardWillHide', () => root.classList.remove('keyboard-open'));

    return () => {
      cancelled = true;
      handles.forEach((h) => h.remove());
      root.classList.remove('keyboard-open');
    };
  }, []);

  // Start each screen at the top, as a native app does.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  return null;
};

export default NativeShell;
