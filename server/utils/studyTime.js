// Study written on the Time page counts as study too, but never twice: the part
// already covered by a session on the Study page is left out.

const DAY = 24 * 60;

const minutesOf = (time) => {
  const [h, m] = String(time || '').split(':').map(Number);
  return Number.isInteger(h) && Number.isInteger(m) ? h * 60 + m : null;
};

// [start, end) in minutes, or null without both times. One that ends "before" it
// starts runs past midnight.
const rangeOf = ({ startTime, endTime }) => {
  const start = minutesOf(startTime);
  const end = minutesOf(endTime);
  if (start === null || end === null || start === end) return null;
  return [start, end < start ? end + DAY : end];
};

// Minutes of `range` that none of `taken` covers.
const uncovered = ([start, end], taken) => {
  let left = 0;
  let at = start;
  for (const [from, to] of [...taken].sort((a, b) => a[0] - b[0])) {
    if (to <= at) continue;
    if (from >= end) break;
    left += Math.max(0, from - at);
    at = Math.max(at, to);
  }
  return left + Math.max(0, end - at);
};

// The Study logs of the Time page that add study time, each with `studyMinutes`:
// what it adds. Both lists are of one user and may hold several days. Without
// both times, a log as long as a session of that day is taken to be that session.
export const studyFromTime = (sessions, timeLogs) => {
  const days = new Map();
  for (const s of sessions) days.set(s.date, [...(days.get(s.date) || []), { range: rangeOf(s), minutes: s.durationMinutes, matched: false }]);

  return timeLogs
    .filter((log) => log.category === 'Study')
    .map((log) => {
      const day = days.get(log.date) || [];
      const range = rangeOf(log);
      const same = day.find((s) => !s.matched && s.minutes === log.durationMinutes && !(range && s.range));
      if (same) {
        same.matched = true;
        return { ...log, studyMinutes: 0 };
      }
      const taken = day.filter((s) => s.range).map((s) => s.range);
      return { ...log, studyMinutes: range ? uncovered(range, taken) : log.durationMinutes };
    })
    .filter((log) => log.studyMinutes > 0);
};
