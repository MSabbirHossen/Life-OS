// Calendar arithmetic. Dates are "YYYY-MM-DD" and times "HH:mm" on the user's
// own clock. No imports, so it can be tested with node --test.

const DAY_MS = 86400000;
const toMs = (date) => Date.parse(`${date}T00:00:00Z`);
const toDate = (ms) => new Date(ms).toISOString().slice(0, 10);

export const isDate = (value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return false;
  const ms = toMs(value);
  return Number.isFinite(ms) && toDate(ms) === value;
};

export const addDays = (date, days) => toDate(toMs(date) + days * DAY_MS);
export const daysBetween = (from, to) => Math.round((toMs(to) - toMs(from)) / DAY_MS);
export const weekdayOf = (date) => new Date(toMs(date)).getUTCDay();
export const startOfWeek = (date) => addDays(date, -weekdayOf(date));
export const weekOf = (date) => Array.from({ length: 7 }, (_, i) => addDays(startOfWeek(date), i));

// The same day in another month, or that month's last day when it is shorter.
export const addMonths = (date, months) => {
  const [y, m, d] = date.split('-').map(Number);
  const last = new Date(Date.UTC(y, m + months, 0)).getUTCDate();
  return toDate(Date.UTC(y, m - 1 + months, Math.min(d, last)));
};

// The full weeks that cover a month.
export const monthGrid = (date) => {
  const first = `${date.slice(0, 7)}-01`;
  const start = startOfWeek(first);
  const weeks = Math.ceil((weekdayOf(first) + daysBetween(first, addMonths(first, 1))) / 7);
  return Array.from({ length: weeks * 7 }, (_, i) => addDays(start, i));
};

export const toMinutes = (time) => {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
};
export const toTime = (minutes) =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

const startsOn = (event, date) => {
  if (date < event.startDate || event.doneDates?.includes(date)) return false;
  if (event.repeat === 'none' || !event.repeat) return date === event.startDate;
  if (event.repeatUntil && date > event.repeatUntil) return false;
  if (event.skipDates?.includes(date)) return false;
  if (event.repeat === 'daily') return true;
  if (event.repeat === 'weekly') {
    return event.repeatDays?.length ? event.repeatDays.includes(weekdayOf(date)) : weekdayOf(date) === weekdayOf(event.startDate);
  }
  // Months without that day (the 31st, 29 February) are skipped.
  if (event.repeat === 'monthly') return date.slice(8) === event.startDate.slice(8);
  if (event.repeat === 'yearly') return date.slice(5) === event.startDate.slice(5);
  return false;
};

const byStart = (a, b) =>
  a.start.localeCompare(b.start) ||
  Number(b.event.allDay) - Number(a.event.allDay) ||
  (a.event.startTime || '').localeCompare(b.event.startTime || '') ||
  a.event.title.localeCompare(b.event.title);

// Every time an event happens between two days: [{ event, start, end, key }].
export const occurrencesBetween = (events, from, to) => {
  const list = [];
  for (const event of events) {
    const span = daysBetween(event.startDate, event.endDate);
    const early = addDays(from, -span);
    for (let day = early > event.startDate ? early : event.startDate; day <= to; day = addDays(day, 1)) {
      if (startsOn(event, day)) list.push({ event, start: day, end: addDays(day, span), key: `${event._id}:${day}` });
      if (!event.repeat || event.repeat === 'none') break;
    }
  }
  return list.filter((o) => o.end >= from).sort(byStart);
};

// The part of an event that falls on one day, in minutes, or null when it
// doesn't touch that day.
export const partOnDay = (occurrence, date) => {
  const { event, start, end } = occurrence;
  if (date < start || date > end) return null;
  if (event.allDay) return { from: 0, to: 1440 };
  const from = date === start ? toMinutes(event.startTime) : 0;
  const to = date === end ? toMinutes(event.endTime) : 1440;
  // An event that ends at midnight doesn't belong to the next day.
  if (to === 0 && start !== end) return null;
  return { from, to };
};

// Whether an event's time has passed. An all-day event counts from its last day.
export const isOver = ({ event, end }, now = new Date()) => {
  const today = toDate(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  if (end !== today) return end < today;
  return event.allDay || toMinutes(event.endTime) <= now.getHours() * 60 + now.getMinutes();
};

export const onDay = (occurrences, date) =>
  occurrences
    .filter((o) => partOnDay(o, date))
    .sort((a, b) => Number(b.event.allDay) - Number(a.event.allDay) || partOnDay(a, date).from - partOnDay(b, date).from);

// Places a day's timed events side by side where they overlap. Very short ones
// count as `minimum` minutes, the least that can be drawn and tapped.
export const layoutDay = (occurrences, date, minimum = 30) => {
  const items = occurrences
    .filter((o) => !o.event.allDay)
    .map((o) => ({ occurrence: o, part: partOnDay(o, date) }))
    .filter((x) => x.part)
    .map(({ occurrence, part }) => {
      const length = Math.max(part.to - part.from, minimum);
      const top = Math.min(part.from, 1440 - length);
      return { occurrence, top, bottom: top + length, column: 0, columns: 1 };
    })
    .sort((a, b) => a.top - b.top || b.bottom - a.bottom);

  let group = [];
  let ends = [];
  const closeGroup = () => {
    group.forEach((item) => { item.columns = ends.length; });
    group = [];
    ends = [];
  };
  for (const item of items) {
    if (group.length && item.top >= Math.max(...ends)) closeGroup();
    let column = ends.findIndex((end) => end <= item.top);
    if (column === -1) column = ends.length;
    ends[column] = item.bottom;
    item.column = column;
    group.push(item);
  }
  closeGroup();
  return items;
};

// Whether an event is drawn as a bar across days rather than at a time.
const isBar = ({ event, start, end }, touched) => event.allDay || (start !== end && touched > 1);

// Places a week's events in rows, so that one lasting several days is a single
// bar. Gives { items: [{ occurrence, from, to, lane, bar, startsBefore, endsAfter }],
// hidden } where from/to are column numbers and hidden counts, for each day, the
// events that don't fit in `rows`.
export const layoutWeek = (occurrences, days, rows = Infinity) => {
  const items = occurrences
    .map((o) => {
      const on = days.flatMap((day, i) => (partOnDay(o, day) ? [i] : []));
      if (!on.length) return null;
      const from = on[0];
      const to = on[on.length - 1];
      const startsBefore = o.start < days[from];
      const endsAfter = to === days.length - 1 && Boolean(partOnDay(o, addDays(days[to], 1)));
      const bar = isBar(o, on.length + Number(startsBefore) + Number(endsAfter));
      return { occurrence: o, from, to, bar, startsBefore, endsAfter };
    })
    .filter(Boolean)
    .sort(
      (a, b) =>
        Number(b.bar) - Number(a.bar) ||
        a.from - b.from ||
        b.to - a.to ||
        partOnDay(a.occurrence, days[a.from]).from - partOnDay(b.occurrence, days[b.from]).from
    );

  const taken = [];
  const hidden = days.map(() => 0);
  const shown = [];
  for (const item of items) {
    const columns = Array.from({ length: item.to - item.from + 1 }, (_, i) => item.from + i);
    let lane = 0;
    while (columns.some((c) => taken[lane]?.has(c))) lane += 1;
    taken[lane] = new Set([...(taken[lane] || []), ...columns]);
    if (lane < rows) shown.push({ ...item, lane });
    else columns.forEach((c) => { hidden[c] += 1; });
  }
  return { items: shown, hidden };
};

const isRepeating = (event) => Boolean(event.repeat && event.repeat !== 'none');

// What to save when an event is edited. scope: 'this', 'following' or 'all';
// `date` is the day of the occurrence that was opened.
export const planEdit = (event, scope, date, fields) => {
  if (!isRepeating(event)) return { update: fields };
  if (scope === 'this') {
    return {
      create: { ...fields, repeat: 'none', repeatDays: [], repeatUntil: '' },
      update: { skipDates: [...(event.skipDates || []), date] },
    };
  }
  const move = daysBetween(date, fields.startDate);
  if (scope === 'following' && date > event.startDate) {
    return {
      create: {
        ...fields,
        skipDates: (event.skipDates || []).filter((d) => d > date).map((d) => addDays(d, move)),
        ...(event.doneDates?.some((d) => d > date) ? { doneDates: event.doneDates.filter((d) => d > date).map((d) => addDays(d, move)) } : {}),
      },
      update: { repeatUntil: addDays(date, -1) },
    };
  }
  if (fields.repeat === 'none') return { update: { ...fields, skipDates: [] } };
  const startDate = addDays(event.startDate, move);
  return {
    update: {
      ...fields,
      startDate,
      endDate: addDays(startDate, daysBetween(fields.startDate, fields.endDate)),
      skipDates: (event.skipDates || []).map((d) => addDays(d, move)),
      ...(event.doneDates?.length && move ? { doneDates: event.doneDates.map((d) => addDays(d, move)) } : {}),
    },
  };
};

export const planDelete = (event, scope, date) => {
  if (!isRepeating(event) || scope === 'all') return { remove: true };
  if (scope === 'this') return { update: { skipDates: [...(event.skipDates || []), date] } };
  return date > event.startDate ? { update: { repeatUntil: addDays(date, -1) } } : { remove: true };
};

// What marking one day as done does; the server follows the same rule.
export const planDone = (event, date) =>
  isRepeating(event) ? { update: { doneDates: [...(event.doneDates || []), date] } } : { remove: true };
