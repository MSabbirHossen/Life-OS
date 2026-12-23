import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { App as CapacitorApp } from '@capacitor/app';
import { Keyboard } from '@capacitor/keyboard';
import { SplashScreen } from '@capacitor/splash-screen';
import { LocalNotifications } from '@capacitor/local-notifications';
import { SystemBars } from '@capacitor/core';
import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';
import { decideBackAction, runTopBackHandler, systemBarStyleForTheme } from '../utils/nativeBack';
import { askOnce, pathForReminder, syncReminders } from '../utils/reminders';

const ignore = () => {};

// Android-only behaviour. Renders nothing; mount it inside the router, and only
// when running in the native app.
export const NativeShell = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { effectiveTheme } = useTheme();
  const { t } = useLanguage();

  // The app has rendered: remove the launch splash.
  useEffect(() => {
    SplashScreen.hide().catch(ignore);
  }, []);

  // Status and navigation bar icons follow the app theme.
  useEffect(() => {
    SystemBars.setStyle({ style: systemBarStyleForTheme(effectiveTheme) }).catch(ignore);
  }, [effectiveTheme]);

  // Hardware / gesture back.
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
    askOnce(LocalNotifications, localStorage)
      .then(() => syncReminders(LocalNotifications, localStorage, t))
      .catch((err) => console.error('[Reminders]:', err?.code, err?.message));
  }, [t]);

  // A tapped reminder opens the page it is about.
  useEffect(() => {
    let handle;
    let cancelled = false;
    LocalNotifications.addListener('localNotificationActionPerformed', (event) => navigate(pathForReminder(event)))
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
