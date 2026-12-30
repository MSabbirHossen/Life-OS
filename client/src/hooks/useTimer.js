import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { TIMER_CHANGED, clearTimer, readTimer, startTimer } from '../utils/timer';

// The running timer, the same on every page and in every open tab.
export const useTimer = () => {
  const { user } = useAuth();
  const userId = user?._id || '';
  const [timer, setTimer] = useState(() => readTimer(localStorage, userId));

  useEffect(() => {
    const reload = () => setTimer(readTimer(localStorage, userId));
    reload();
    window.addEventListener(TIMER_CHANGED, reload);
    window.addEventListener('storage', reload);
    return () => {
      window.removeEventListener(TIMER_CHANGED, reload);
      window.removeEventListener('storage', reload);
    };
  }, [userId]);

  const start = useCallback((page) => {
    startTimer(localStorage, page, userId);
    window.dispatchEvent(new Event(TIMER_CHANGED));
  }, [userId]);
  const clear = useCallback(() => {
    clearTimer(localStorage);
    window.dispatchEvent(new Event(TIMER_CHANGED));
  }, []);

  return { timer, start, clear };
};
