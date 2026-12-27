// Entries that come newest first, split into days: [{ date, items }].
// Keeps the order it is given; a day is one group even if its entries are apart.
export const groupByDay = (entries, dateOf = (entry) => entry.date) => {
  const groups = new Map();
  for (const entry of entries) {
    const date = String(dateOf(entry) || '').slice(0, 10);
    if (!groups.has(date)) groups.set(date, []);
    groups.get(date).push(entry);
  }
  return [...groups].map(([date, items]) => ({ date, items }));
};

const DAY = 86400000;
const utc = (date) => {
  const [y, m, d] = date.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
};

// 'today', 'yesterday', or null for any other day.
export const nearDay = (date, today) => {
  if (!date) return null;
  const days = Math.round((utc(today) - utc(date)) / DAY);
  return days === 0 ? 'today' : days === 1 ? 'yesterday' : null;
};
