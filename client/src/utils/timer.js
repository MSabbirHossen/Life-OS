import { getFormattedDate } from './dateHelpers.js';

// The running timer of the Time and Study pages, kept on this device so that it
// goes on when the page is closed. `page` is where it was started: that page
// saves it. The storage is passed in, so this can be tested with node --test.

const KEY = 'lifeos_timer';
export const TIMER_CHANGED = 'lifeos-timer-changed';
export const TIMER_PAGES = ['/time-tracker', '/study'];

// { page, startedAt }, or null. A timer of another account is not shown.
export const readTimer = (storage, userId = '') => {
  try {
    const timer = JSON.parse(storage.getItem(KEY));
    return timer && timer.userId === userId && TIMER_PAGES.includes(timer.page) && timer.startedAt > 0 ? timer : null;
  } catch {
    return null;
  }
};

export const startTimer = (storage, page, userId = '', now = Date.now()) =>
  storage.setItem(KEY, JSON.stringify({ page, startedAt: now, userId }));

export const clearTimer = (storage) => storage.removeItem(KEY);

const timeOf = (date) => `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;

// What the form is filled in with. Less than a minute counts as one. After a
// whole day the end is left open: it was forgotten, and two times of day can't
// hold that long.
export const timerSpan = (timer, now = Date.now()) => {
  const start = new Date(timer.startedAt);
  const minutes = Math.max(1, Math.round((now - timer.startedAt) / 60000));
  const span = { date: getFormattedDate(start), startTime: timeOf(start) };
  if (minutes >= 1440) return { ...span, endTime: '', minutes: null };
  return { ...span, endTime: timeOf(new Date(timer.startedAt + minutes * 60000)), minutes };
};
