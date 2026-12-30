// Checks for calendar events, kept apart from the database.
import { createHash } from 'node:crypto';

export const EVENT_COLORS = ['indigo', 'teal', 'coral', 'amber', 'sky', 'purple'];
export const EVENT_REPEATS = ['none', 'daily', 'weekly', 'monthly', 'yearly'];

const FIELDS = [
  'title', 'allDay', 'startDate', 'startTime', 'endDate', 'endTime', 'repeat', 'repeatDays',
  'repeatUntil', 'skipDates', 'reminderMinutes', 'color', 'location', 'notes',
];
// The same for two events that hold the same. Shows whether the user has changed
// an imported event since.
export const eventFingerprint = (event) =>
  createHash('sha256').update(JSON.stringify(FIELDS.map((key) => event[key] ?? null))).digest('hex');

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const DAY_MS = 86400000;
const MAX_DAYS = 366;

const toMs = (date) => Date.parse(`${date}T00:00:00Z`);

export const isDate = (value) => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const ms = toMs(value);
  // Rejects days that don't exist, such as 30 February.
  return Number.isFinite(ms) && new Date(ms).toISOString().slice(0, 10) === value;
};

const shift = (date, days) => new Date(toMs(date) + days * DAY_MS).toISOString().slice(0, 10);

// Returns { event } ready to save, or { error } with a message for the user.
export const readEvent = (body, existing = {}) => {
  const e = {};
  for (const key of FIELDS) {
    const value = body?.[key] !== undefined ? body[key] : existing[key];
    if (value !== undefined) e[key] = value;
  }

  for (const key of ['title', 'location', 'notes', 'repeatUntil']) {
    if (e[key] === undefined || e[key] === null) e[key] = '';
    if (typeof e[key] !== 'string') return { error: `${key} must be text` };
    e[key] = e[key].trim();
  }
  if (!e.title) return { error: 'Add a title' };
  if (e.title.length > 200 || e.location.length > 200 || e.notes.length > 5000) return { error: 'That text is too long' };

  e.allDay = e.allDay === true;
  if (!isDate(e.startDate) || !isDate(e.endDate)) return { error: 'Choose a valid date' };
  if (e.allDay) {
    e.startTime = '';
    e.endTime = '';
  } else if (!TIME.test(e.startTime) || !TIME.test(e.endTime)) {
    return { error: 'Choose a valid time' };
  }
  if (`${e.endDate}T${e.endTime}` < `${e.startDate}T${e.startTime}`) return { error: 'The end must be after the start' };
  if ((toMs(e.endDate) - toMs(e.startDate)) / DAY_MS >= MAX_DAYS) return { error: 'An event can last a year at most' };

  e.repeat = e.repeat || 'none';
  if (!EVENT_REPEATS.includes(e.repeat)) return { error: 'Unknown repeat option' };
  e.color = e.color || 'indigo';
  if (!EVENT_COLORS.includes(e.color)) return { error: 'Unknown colour' };

  if (e.repeat === 'none') {
    e.repeatUntil = '';
    e.skipDates = [];
  }
  if (e.repeatUntil && !isDate(e.repeatUntil)) return { error: 'Choose a valid date' };

  const days = e.repeat === 'weekly' ? e.repeatDays ?? [] : [];
  if (!Array.isArray(days) || days.some((d) => !Number.isInteger(d) || d < 0 || d > 6)) return { error: 'Unknown weekday' };
  e.repeatDays = [...new Set(days)].sort();
  if (e.repeat === 'weekly') {
    if (!e.repeatDays.length) e.repeatDays = [new Date(toMs(e.startDate)).getUTCDay()];
    // Start on the first day the event really happens.
    let move = 0;
    while (!e.repeatDays.includes(new Date(toMs(shift(e.startDate, move))).getUTCDay())) move += 1;
    if (move) {
      e.startDate = shift(e.startDate, move);
      e.endDate = shift(e.endDate, move);
    }
  }
  if (e.repeatUntil && e.repeatUntil < e.startDate) return { error: 'The last day must be after the start' };

  const skips = e.skipDates ?? [];
  if (!Array.isArray(skips) || skips.length > 5000 || !skips.every(isDate)) return { error: 'Choose a valid date' };
  e.skipDates = [...new Set(skips)].sort();

  // Not in FIELDS: marking a day as done is no change to the event, so a Google
  // import still updates it. Only set when sent, so an import keeps what is saved.
  if (body?.doneDates !== undefined) {
    const done = body.doneDates;
    if (!Array.isArray(done) || done.length > 5000 || !done.every(isDate)) return { error: 'Choose a valid date' };
    e.doneDates = [...new Set(done)].sort();
  }

  if (e.reminderMinutes === undefined || e.reminderMinutes === '') e.reminderMinutes = null;
  if (e.reminderMinutes !== null && (!Number.isInteger(e.reminderMinutes) || e.reminderMinutes < 0 || e.reminderMinutes > 40320)) {
    return { error: 'Unknown reminder option' };
  }
  return { event: e };
};
