import { dateFormatter, formatHourOf, formatTime } from './locale.js';

// "09:30" as the reader writes it, e.g. "9:30 AM".
export const formatEventTime = (time, language) => {
  const [h, m] = time.split(':').map(Number);
  return formatTime(new Date(2026, 0, 1, h, m), language);
};

export const formatHour = formatHourOf;

export const formatDay = (date, language, options) => {
  const [y, m, d] = date.split('-').map(Number);
  return dateFormatter(language, options).format(new Date(y, m - 1, d));
};

// Fasting times used to be typed by hand: "04:45 AM", "6.18 pm". A time field
// needs "HH:MM". Empty when it isn't a time.
export const toTimeValue = (text) => {
  const [, h, m, half] = /^\s*(\d{1,2})[:.](\d{2})\s*([ap])?/i.exec(text || '') || [];
  if (!h || Number(h) > 23 || Number(m) > 59) return '';
  const hour = half ? (Number(h) % 12) + (half.toLowerCase() === 'p' ? 12 : 0) : Number(h);
  return `${String(hour).padStart(2, '0')}:${m}`;
};

// Such a time as the reader writes it, or as it was typed.
export const showTime = (text, language) => {
  const time = toTimeValue(text);
  return time ? formatEventTime(time, language) : text;
};
