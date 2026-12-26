// Reads the user's Google calendars, from this device straight to Google. The
// access token is never sent to Life OS or kept.
import { addDays } from './calendar.js';
import { convertGoogleDays, convertGoogleItems, nearestColor } from './outsideEvents.js';

export const CALENDAR_SCOPE = 'https://www.googleapis.com/auth/calendar.readonly';
const API = 'https://www.googleapis.com/calendar/v3';
// Repeating events with a pattern Life OS lacks come in day by day, for this long.
const YEARS_BACK = 1;
const YEARS_AHEAD = 2;
const AT_ONCE = 4;
// Kept under the server's limits: 500 events and 1 MB.
const BATCH = 200;
const BATCH_CHARS = 250000;

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const failure = (code, message = code) => Object.assign(new Error(message), { code });

const get = async (token, path, params, fetcher, tries = 3) => {
  let res;
  try {
    res = await fetcher(`${API}${path}?${new URLSearchParams(params)}`, { headers: { Authorization: `Bearer ${token}` } });
  } catch (err) {
    throw failure('offline', err.message);
  }
  if (res.ok) return res.json();
  const error = (await res.json().catch(() => null))?.error;
  const reasons = [...(error?.errors || []), ...(error?.details || [])].map((e) => e.reason);
  if (res.status === 429 || res.status >= 500 || reasons.some((r) => /rateLimitExceeded/i.test(r))) {
    if (tries <= 1) throw failure('busy', error?.message);
    await wait((4 - tries) * 1000);
    return get(token, path, params, fetcher, tries - 1);
  }
  if (res.status === 401) throw failure('expired', error?.message);
  if (reasons.some((r) => ['accessNotConfigured', 'SERVICE_DISABLED'].includes(r))) throw failure('notEnabled', error?.message);
  throw failure(res.status === 403 ? 'denied' : 'failed', error?.message);
};

const getAll = async (token, path, params, fetcher) => {
  const items = [];
  let pageToken = '';
  do {
    const page = await get(token, path, { ...params, ...(pageToken && { pageToken }) }, fetcher);
    items.push(...(page.items || []));
    pageToken = page.nextPageToken || '';
  } while (pageToken);
  return items;
};

// The calendars to choose from. The user's own are chosen to begin with;
// holidays and other people's are not.
export const listCalendars = async (token, fetcher = fetch) =>
  (await getAll(token, '/users/me/calendarList', { minAccessRole: 'reader', maxResults: 250 }, fetcher))
    .map((c) => ({
      id: c.id,
      name: c.summaryOverride || c.summary || c.id,
      hex: c.backgroundColor,
      color: nearestColor(c.backgroundColor),
      timeZone: c.timeZone,
      defaultReminders: c.defaultReminders || [],
      primary: Boolean(c.primary),
      chosen: Boolean(c.primary || c.accessRole === 'owner'),
    }))
    .sort((a, b) => Number(b.primary) - Number(a.primary) || Number(b.chosen) - Number(a.chosen) || a.name.localeCompare(b.name));

// Every event of the chosen calendars. An event that is in two of them comes once.
export const readCalendars = async (token, calendars, { today, onProgress = () => {}, fetcher = fetch, ...options }) => {
  const from = addDays(today, -365 * YEARS_BACK);
  const range = { timeMin: `${from}T00:00:00Z`, timeMax: `${addDays(today, 365 * YEARS_AHEAD)}T00:00:00Z` };
  const seen = new Set();
  const all = [];
  for (const calendar of calendars) {
    const path = `/calendars/${encodeURIComponent(calendar.id)}/events`;
    const items = (await getAll(token, path, { maxResults: 2500 }, fetcher)).filter((item) => {
      if (!item.iCalUID || item.status === 'cancelled') return true;
      const start = item.originalStartTime || {};
      const key = `${item.iCalUID} ${start.dateTime ? Date.parse(start.dateTime) : start.date || ''} ${item.recurrence ? 'series' : ''}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    const { events, expand } = convertGoogleItems(items, calendar, options);
    all.push(...events);
    onProgress(all.length);
    for (let i = 0; i < expand.length; i += AT_ONCE) {
      const days = await Promise.all(
        expand.slice(i, i + AT_ONCE).map((id) => getAll(token, `${path}/${encodeURIComponent(id)}/instances`, { ...range, maxResults: 2500 }, fetcher))
      );
      all.push(...convertGoogleDays(days.flat(), calendar, options));
      onProgress(all.length);
    }
  }
  return { events: all, from };
};

// Saves them through `post(url, body)`. Importing again updates what changed in
// Google and leaves alone what the user changed here.
export const saveImport = async (post, { events, from }, calendars, onProgress = () => {}) => {
  const run = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  const total = { added: 0, updated: 0, kept: 0, skipped: 0, removed: 0 };
  let batch = [];
  let chars = 0;
  let done = 0;
  const send = async () => {
    if (!batch.length) return;
    const counts = await post('/calendar/import', { run, events: batch });
    for (const key of Object.keys(counts)) total[key] += counts[key];
    done += batch.length;
    onProgress(done);
    batch = [];
    chars = 0;
  };
  for (const event of events) {
    const size = JSON.stringify(event).length;
    if (batch.length >= BATCH || chars + size > BATCH_CHARS) await send();
    batch.push(event);
    chars += size;
  }
  await send();
  const { removed } = await post('/calendar/import/finish', { run, from, calendars: calendars.map((c) => c.id) });
  return { ...total, removed };
};
