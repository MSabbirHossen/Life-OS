// Turns events from Google Calendar, other apps and .ics files into Life OS
// events. No network or device calls, so it can be tested with node --test.
import { addDays, daysBetween, isDate, occurrencesBetween, toMinutes, toTime, weekdayOf } from './calendar.js';

const DAY_MS = 86400000;
const WEEKDAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
// The choices in the event form.
const REMINDERS = [0, 5, 10, 30, 60, 1440];

/* ---------- Clocks ---------- */

const formats = new Map();
const formatFor = (timeZone) => {
  if (!formats.has(timeZone)) {
    formats.set(timeZone, new Intl.DateTimeFormat('en-US', {
      timeZone, calendar: 'gregory', numberingSystem: 'latn', hourCycle: 'h23',
      year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
    }));
  }
  return formats.get(timeZone);
};

// What the clocks in a time zone show at a moment: { date, time }.
export const clockAt = (ms, timeZone) => {
  const p = Object.fromEntries(formatFor(timeZone).formatToParts(ms).map(({ type, value }) => [type, value]));
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
};

// The moment at which the clocks in a time zone show a date and time.
const momentOf = (date, time, timeZone) => {
  const wanted = Date.parse(`${date}T${time}:00Z`);
  let ms = wanted;
  for (let i = 0; i < 2; i += 1) {
    const shown = clockAt(ms, timeZone);
    ms += wanted - Date.parse(`${shown.date}T${shown.time}:00Z`);
  }
  return ms;
};

const isZone = (timeZone) => {
  try {
    return Boolean(timeZone && formatFor(timeZone));
  } catch {
    return false;
  }
};

// Whether two zones show the same time over the year that follows, so that a
// repeating event stays on the same days and hours.
const sameClock = (ms, a, b) => {
  if (a === b) return true;
  if (!isZone(a)) return false;
  for (let i = 0; i <= 12; i += 1) {
    const at = ms + i * 30 * DAY_MS;
    const x = clockAt(at, a);
    const y = clockAt(at, b);
    if (x.date !== y.date || x.time !== y.time) return false;
  }
  return true;
};

/* ---------- iCalendar values and repeat rules ---------- */

// "20261226", "20261226T093000" or "20261226T093000Z", on the user's clock.
const readStamp = (value, zone, timeZone) => {
  const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})\d{0,2}(Z)?)?$/.exec((value || '').trim());
  if (!m) return null;
  const date = `${m[1]}-${m[2]}-${m[3]}`;
  if (!isDate(date)) return null;
  if (!m[4]) return { date, time: '' };
  const time = `${m[4]}:${m[5]}`;
  if (m[6]) return clockAt(Date.parse(`${date}T${time}:00Z`), timeZone);
  return isZone(zone) ? clockAt(momentOf(date, time, zone), timeZone) : { date, time };
};

// "EXDATE;TZID=Asia/Riyadh:20261226T093000" -> { name, params, value }
const readLine = (line) => {
  const m = /^([A-Za-z0-9-]+)((?:;[^=;:]+=(?:"[^"]*"|[^;:]*))*):([\s\S]*)$/.exec(line);
  if (!m) return null;
  const params = {};
  for (const [, key, value] of m[2].matchAll(/;([^=]+)=("[^"]*"|[^;]*)/g)) params[key.toUpperCase()] = value.replace(/^"|"$/g, '');
  return { name: m[1].toUpperCase(), params, value: m[3] };
};

// The day of the nth time an event happens; '' when that is over 100 years away.
const nthDay = (event, count) => {
  const perTime = { daily: 1, weekly: 7, monthly: 62, yearly: 366 * 8 }[event.repeat];
  const span = Math.min(count * perTime, 36600);
  return occurrencesBetween([event], event.startDate, addDays(event.startDate, span))[count - 1]?.start || '';
};

// The repeat fields for these iCalendar lines, or null when Life OS has no such
// pattern (every second week, the last Friday, …).
export const readRepeat = (lines, { startDate, startTime }, timeZone) => {
  const parts = lines.map((line) => readLine(line.includes(':') ? line : `RRULE:${line}`)).filter(Boolean);
  const rules = parts.filter((p) => p.name === 'RRULE');
  if (rules.length !== 1 || parts.some((p) => p.name === 'RDATE' || p.name === 'EXRULE')) return null;
  const rule = Object.fromEntries(rules[0].value.trim().split(';').filter(Boolean).map((x) => x.toUpperCase().split('=')));
  const known = ['FREQ', 'INTERVAL', 'UNTIL', 'COUNT', 'WKST', 'BYDAY', 'BYMONTHDAY', 'BYMONTH'];
  if (Object.keys(rule).some((key) => !known.includes(key)) || Number(rule.INTERVAL || 1) !== 1) return null;

  let repeat = { DAILY: 'daily', WEEKLY: 'weekly', MONTHLY: 'monthly', YEARLY: 'yearly' }[rule.FREQ];
  if (!repeat) return null;
  let repeatDays = [];
  const [, month, day] = startDate.split('-').map(Number);
  if (repeat === 'daily' || repeat === 'weekly') {
    if (rule.BYMONTH || rule.BYMONTHDAY) return null;
    if (rule.BYDAY) {
      repeatDays = rule.BYDAY.split(',').map((d) => WEEKDAYS.indexOf(d)).sort();
      repeat = 'weekly';
    } else if (repeat === 'weekly') repeatDays = [weekdayOf(startDate)];
    if (repeat === 'weekly' && (repeatDays.includes(-1) || !repeatDays.includes(weekdayOf(startDate)))) return null;
  } else {
    if (rule.BYDAY || (rule.BYMONTHDAY && Number(rule.BYMONTHDAY) !== day)) return null;
    if (rule.BYMONTH && (repeat === 'monthly' || Number(rule.BYMONTH) !== month)) return null;
  }

  let repeatUntil = '';
  if (rule.UNTIL) {
    const until = readStamp(rule.UNTIL, timeZone, timeZone);
    if (!until) return null;
    // The last time may not start after the moment the rule ends.
    repeatUntil = until.time && startTime && startTime > until.time ? addDays(until.date, -1) : until.date;
    if (repeatUntil < startDate) repeatUntil = startDate;
  } else if (rule.COUNT) {
    const count = Number(rule.COUNT);
    if (!Number.isInteger(count) || count < 1) return null;
    repeatUntil = nthDay({ startDate, endDate: startDate, title: '', repeat, repeatDays }, count);
  }

  const skipDates = parts
    .filter((p) => p.name === 'EXDATE')
    .flatMap((p) => p.value.split(',').map((v) => readStamp(v, p.params.TZID, timeZone)?.date))
    .filter(Boolean);
  return { repeat, repeatDays, repeatUntil, skipDates };
};

/* ---------- Google Calendar ---------- */

const GOOGLE_COLORS = {
  1: 'purple', 2: 'teal', 3: 'purple', 4: 'coral', 5: 'amber', 6: 'amber', 7: 'sky', 8: 'indigo', 9: 'indigo', 10: 'teal', 11: 'coral',
};
const COLORS = { indigo: '#4B3FD1', teal: '#0F7A6B', coral: '#D0402B', amber: '#E08A1E', sky: '#1E9BC8', purple: '#8E4FC7' };

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
// The Life OS colour closest to a calendar's own.
export const nearestColor = (hex) => {
  if (!/^#[0-9a-f]{6}$/i.test(hex || '')) return 'indigo';
  const wanted = rgb(hex);
  const distance = (name) => rgb(COLORS[name]).reduce((sum, v, i) => sum + (v - wanted[i]) ** 2, 0);
  return Object.keys(COLORS).reduce((best, name) => (distance(name) < distance(best) ? name : best));
};

// Google keeps some descriptions as HTML.
const plainText = (html) =>
  (html || '')
    .replace(/<br\s*\/?>|<\/(p|div|li|h\d)>/gi, '\n')
    .replace(/<\/?[a-z][^>]*>/gi, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

const closest = (minutes) => REMINDERS.reduce((best, m) => (Math.abs(m - minutes) < Math.abs(best - minutes) ? m : best));

const googleReminder = ({ reminders }, allDay, calendar) => {
  const list = reminders?.useDefault ? (allDay ? [] : calendar.defaultReminders) : reminders?.overrides;
  const minutes = (list || []).filter((r) => r.method === 'popup').map((r) => r.minutes);
  if (!minutes.length) return null;
  const last = Math.min(...minutes);
  // All-day events count from midnight, so any time before it is the day before.
  return allDay ? (last > 0 ? 1440 : 0) : closest(last);
};

const googleTimes = ({ start, end }, timeZone) => {
  if (start?.date) {
    // Google's last day is the day after the event.
    const last = end?.date ? addDays(end.date, -1) : start.date;
    return { allDay: true, startDate: start.date, startTime: '', endDate: last < start.date ? start.date : last, endTime: '' };
  }
  const from = Date.parse(start?.dateTime);
  if (!Number.isFinite(from)) return null;
  const to = Date.parse(end?.dateTime);
  const a = clockAt(from, timeZone);
  const b = clockAt(Number.isFinite(to) ? Math.max(from, to) : from, timeZone);
  return { allDay: false, startDate: a.date, startTime: a.time, endDate: b.date, endTime: b.time };
};

const convertGoogle = (item, calendar, { timeZone, untitled, reminders }) => {
  const times = googleTimes(item, timeZone);
  if (!times) return null;
  const notes = plainText(item.description);
  const link = item.hangoutLink && !notes.includes(item.hangoutLink) ? item.hangoutLink : '';
  return {
    googleCalendar: calendar.id,
    googleId: item.id,
    title: (item.summary || '').trim().slice(0, 200) || untitled,
    ...times,
    repeat: 'none',
    repeatDays: [],
    repeatUntil: '',
    skipDates: [],
    reminderMinutes: reminders ? googleReminder(item, times.allDay, calendar) : null,
    color: GOOGLE_COLORS[item.colorId] || calendar.color,
    location: (item.location || '').trim().slice(0, 200),
    notes: [link, notes].filter(Boolean).join('\n\n').slice(0, 5000),
  };
};

const isWanted = (item) =>
  item.status !== 'cancelled' &&
  item.eventType !== 'workingLocation' &&
  !item.attendees?.some((a) => a.self && a.responseStatus === 'declined');

// One calendar's items as Life OS events: { events, expand }. `expand` lists the
// repeating events whose pattern Life OS lacks; their days are imported singly.
export const convertGoogleItems = (items, calendar, options) => {
  const { timeZone } = options;
  const events = [];
  const series = new Map();
  const expand = [];
  for (const item of items) {
    if (!item.recurrence || !isWanted(item)) continue;
    const event = convertGoogle(item, calendar, options);
    if (!event) continue;
    const steady = event.allDay || sameClock(Date.parse(item.start.dateTime), item.start.timeZone || calendar.timeZone, timeZone);
    const repeat = steady ? readRepeat(item.recurrence, event, timeZone) : null;
    if (repeat) {
      Object.assign(event, repeat);
      series.set(item.id, event);
      events.push(event);
    } else expand.push(item.id);
  }
  for (const item of items) {
    if (item.recurrence || expand.includes(item.recurringEventId)) continue;
    // A day of a repeating event that was moved, changed or cancelled.
    const parent = series.get(item.recurringEventId);
    const original = parent && googleTimes({ start: item.originalStartTime }, timeZone);
    if (original) parent.skipDates.push(original.startDate);
    const event = isWanted(item) && convertGoogle(item, calendar, options);
    if (event) events.push(event);
  }
  return { events, expand };
};

export const convertGoogleDays = (items, calendar, options) =>
  items.filter(isWanted).map((item) => convertGoogle(item, calendar, options)).filter(Boolean);

/* ---------- Events handed over by other apps ---------- */

const withEnd = (draft, end) => {
  if (end && `${end.date}T${end.time}` >= `${draft.startDate}T${draft.startTime}`) return { ...draft, endDate: end.date, endTime: end.time };
  const minutes = toMinutes(draft.startTime) + 60;
  return { ...draft, endDate: addDays(draft.startDate, Math.floor(minutes / 1440)), endTime: toTime(minutes % 1440) };
};

const allDayDraft = (startDate, endDate) => ({
  allDay: true, startDate, startTime: '09:00', endDate: endDate > startDate ? endDate : startDate, endTime: '10:00',
});

const addRepeat = (draft, lines, timeZone) => {
  if (!lines.length) return draft;
  const repeat = readRepeat(lines, { startDate: draft.startDate, startTime: draft.allDay ? '' : draft.startTime }, timeZone);
  return repeat ? { ...draft, ...repeat } : { ...draft, lostRepeat: true };
};

const texts = (title, location, notes) => ({
  title: (title || '').trim().slice(0, 200),
  location: (location || '').trim().slice(0, 200),
  notes: plainText(notes).slice(0, 5000),
});

// Android's "insert event" request: { title, notes, location, begin, end, allDay, rrule }.
// Without a time, the form chooses its own.
export const draftFromRequest = (data, timeZone) => {
  const base = texts(data.title, data.location, data.notes);
  if (!Number.isFinite(data.begin) || data.begin <= 0) return base;
  const start = clockAt(data.begin, timeZone);
  const hasEnd = Number.isFinite(data.end) && data.end > data.begin;
  let draft;
  if (data.allDay) {
    // Some apps send midnight in UTC, others midnight on the phone's clock.
    const dayOf = (ms) => (ms % DAY_MS === 0 ? new Date(ms).toISOString().slice(0, 10) : clockAt(ms, timeZone).date);
    const from = dayOf(data.begin);
    draft = allDayDraft(from, hasEnd ? dayOf(data.end - (data.end - data.begin >= DAY_MS ? DAY_MS : 0)) : from);
  } else {
    draft = withEnd({ allDay: false, startDate: start.date, startTime: start.time }, hasEnd && clockAt(data.end, timeZone));
  }
  return addRepeat({ ...base, ...draft }, data.rrule ? [data.rrule] : [], timeZone);
};

const unescape = (text = '') => text.replace(/\\([nN,;\\])/g, (_, c) => (/n/i.test(c) ? '\n' : c));

// "P1DT2H30M" in minutes.
const readDuration = (value) => {
  const m = /^P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:\d+S)?)?$/.exec(value || '');
  return m ? Number(m[1] || 0) * 10080 + Number(m[2] || 0) * 1440 + Number(m[3] || 0) * 60 + Number(m[4] || 0) : 0;
};

// The first event in an .ics file: { draft, count }, or null without one.
export const draftFromIcs = (text, timeZone) => {
  const lines = (text || '').replace(/\r\n?/g, '\n').replace(/\n[ \t]/g, '').split('\n');
  const found = [];
  let inside = [];
  for (const raw of lines) {
    const line = readLine(raw);
    if (!line) continue;
    if (line.name === 'BEGIN') {
      inside.push(line.value.trim().toUpperCase());
      if (inside.at(-1) === 'VEVENT') found.push([]);
    } else if (line.name === 'END') inside = inside.slice(0, -1);
    // Alarms inside an event have descriptions of their own.
    else if (inside.at(-1) === 'VEVENT') found.at(-1).push({ ...line, raw });
  }
  const event = found.find((e) => !e.some((l) => l.name === 'RECURRENCE-ID')) || found[0];
  if (!event) return null;
  const get = (name) => event.find((l) => l.name === name);
  const stamp = (line) => line && readStamp(line.value, line.params.TZID, timeZone);
  const start = stamp(get('DTSTART'));
  if (!start) return null;
  let end = stamp(get('DTEND'));
  const minutes = readDuration(get('DURATION')?.value.trim());

  let draft;
  if (!start.time) {
    const days = end ? daysBetween(start.date, end.date) : Math.floor(minutes / 1440);
    draft = allDayDraft(start.date, addDays(start.date, Math.max(0, days - 1)));
  } else {
    if (!end && minutes) {
      const total = toMinutes(start.time) + minutes;
      end = { date: addDays(start.date, Math.floor(total / 1440)), time: toTime(total % 1440) };
    }
    draft = withEnd({ allDay: false, startDate: start.date, startTime: start.time }, end);
  }
  const base = texts(unescape(get('SUMMARY')?.value), unescape(get('LOCATION')?.value), unescape(get('DESCRIPTION')?.value));
  const repeat = event.filter((l) => ['RRULE', 'RDATE', 'EXRULE', 'EXDATE'].includes(l.name)).map((l) => l.raw);
  return { draft: addRepeat({ ...base, ...draft }, repeat, timeZone), count: found.filter((e) => !e.some((l) => l.name === 'RECURRENCE-ID')).length };
};
