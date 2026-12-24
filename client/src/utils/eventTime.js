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
