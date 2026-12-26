const formatters = new Map();
const formatter = (language, options) => {
  const key = `${language}${JSON.stringify(options)}`;
  if (!formatters.has(key)) formatters.set(key, new Intl.DateTimeFormat(language, options));
  return formatters.get(key);
};

// "09:30" as the reader writes it, e.g. "9:30 AM".
export const formatEventTime = (time, language) => {
  const [h, m] = time.split(':').map(Number);
  return formatter(language, { hour: 'numeric', minute: '2-digit' }).format(new Date(2026, 0, 1, h, m));
};

export const formatHour = (hour, language) =>
  formatter(language, { hour: 'numeric' }).format(new Date(2026, 0, 1, hour));

export const formatDay = (date, language, options) => {
  const [y, m, d] = date.split('-').map(Number);
  return formatter(language, options).format(new Date(y, m - 1, d));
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
