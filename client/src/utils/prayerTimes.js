// Prayer times, calculated on the device (no server or location needed: the
// reader picks a city). No browser imports, so it can be tested with node --test.
import { CalculationMethod, Coordinates, HighLatitudeRule, Madhab, PrayerTimes } from 'adhan';
import { CITIES, DEFAULT_CITY } from '../config/cities.js';
import { addDays } from './calendar.js';
import { hijriParts } from './hijri.js';
import { formatNumber, formatTime, formatTimeSpan } from './locale.js';

export const PRAYER_KEY = 'lifeos_prayer';
export const PRAYER_CHANGED = 'lifeos-prayer-changed';

// The five prayers, plus sunrise (shown, never notified).
export const PRAYERS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
export const TIMES = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];
export const METHODS = [
  'UmmAlQura', 'Karachi', 'MuslimWorldLeague', 'Egyptian', 'Dubai', 'Qatar', 'Kuwait',
  'Turkey', 'Singapore', 'NorthAmerica', 'MoonsightingCommittee',
];
export const BEFORE = [0, 5, 10, 15, 30];
// What the round clock counts down: the current prayer's time, or until the next one.
export const CLOCKS = ['current', 'next'];

const COUNTRY_METHOD = {
  SA: 'UmmAlQura', BH: 'UmmAlQura', BD: 'Karachi', PK: 'Karachi', IN: 'Karachi', AE: 'Dubai', QA: 'Qatar', KW: 'Kuwait',
  EG: 'Egyptian', TR: 'Turkey', MY: 'Singapore', SG: 'Singapore', ID: 'Singapore', US: 'NorthAmerica', CA: 'NorthAmerica',
  GB: 'MoonsightingCommittee',
};
const HANAFI = ['BD', 'PK', 'IN'];

export const deviceTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
export const cityFor = (id) => CITIES.find((c) => c.id === id) || null;
export const suggestCity = (timeZone) => CITIES.find((c) => c.timeZone === timeZone)?.id || DEFAULT_CITY;
export const defaultMethod = (city) => COUNTRY_METHOD[city?.country] || 'MuslimWorldLeague';
export const defaultAsr = (city) => (HANAFI.includes(city?.country) ? 'hanafi' : 'standard');

// Saved choices over the defaults. An empty method or Asr follows the city's
// country. Notifications start off: the suggested city may be wrong. The silent
// countdown in the notification panel names its city, so it starts on.
export const loadPrayerSettings = (storage, timeZone = deviceTimeZone()) => {
  let s = {};
  try {
    s = JSON.parse(storage.getItem(PRAYER_KEY)) || {};
  } catch {
    // Unreadable settings: use the defaults.
  }
  return {
    city: cityFor(s.city) ? s.city : suggestCity(timeZone),
    method: METHODS.includes(s.method) ? s.method : '',
    asr: ['standard', 'hanafi'].includes(s.asr) ? s.asr : '',
    clock: CLOCKS.includes(s.clock) ? s.clock : 'current',
    notify: s.notify === true,
    countdown: s.countdown !== false,
    ask: s.ask !== false,
    before: BEFORE.includes(s.before) ? s.before : 0,
    muted: Array.isArray(s.muted) ? PRAYERS.filter((p) => s.muted.includes(p)) : [],
  };
};

export const savePrayerSettings = (storage, settings) => storage.setItem(PRAYER_KEY, JSON.stringify(settings));

export const notifiesPrayers = (settings) =>
  Boolean(settings.notify && settings.city && settings.muted.length < PRAYERS.length);

// Half an hour after a prayer starts, the device asks to record it.
export const asksPrayers = (settings) => notifiesPrayers(settings) && settings.ask;

// The date (YYYY-MM-DD) it is in a time zone.
export const dateIn = (now, timeZone) => {
  const parts = new Intl.DateTimeFormat('en-u-ca-gregory-nu-latn', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
  const get = (type) => parts.find((p) => p.type === type).value;
  return `${get('year')}-${get('month')}-${get('day')}`;
};

// { fajr: Date, sunrise: Date, …, sunset: Date } for one day, or null without a city.
export const prayerTimesOn = (date, settings) => {
  const city = cityFor(settings.city);
  if (!city) return null;
  const method = settings.method || defaultMethod(city);
  const params = CalculationMethod[method]();
  const coordinates = new Coordinates(city.lat, city.lng);
  params.madhab = (settings.asr || defaultAsr(city)) === 'hanafi' ? Madhab.Hanafi : Madhab.Shafi;
  params.highLatitudeRule = HighLatitudeRule.recommended(coordinates);
  // Umm al-Qura puts Isha two hours after Maghrib in Ramadan instead of 90 minutes.
  if (method === 'UmmAlQura' && hijriParts(date)?.month === 9) params.ishaInterval = 120;
  const [y, m, d] = date.split('-').map(Number);
  const times = new PrayerTimes(coordinates, new Date(y, m - 1, d), params);
  return Object.fromEntries([...TIMES, 'sunset'].map((id) => [id, times[id]]));
};

// The arcs of the round clock: when each prayer can be prayed (Isha until the
// middle of the night).
export const clockArcs = (date, settings) => {
  const times = prayerTimesOn(date, settings);
  const nextFajr = prayerTimesOn(addDays(date, 1), settings).fajr;
  const midnight = Math.round((times.maghrib.getTime() + nextFajr.getTime()) / 2);
  const ends = { fajr: times.sunrise, dhuhr: times.asr, asr: times.maghrib, maghrib: times.isha, isha: midnight };
  return PRAYERS.map((id) => ({ id, from: times[id].getTime(), to: Number(ends[id]) }));
};

// Awqat al-nahy, when voluntary prayer is forbidden: from sunrise until the sun
// is a spear's length high, when it stands at its zenith, and while it sets.
// The usual estimates in minutes, around the city's own times for the day.
const NAHY = { sunrise: 15, zenith: 10, sunset: 15 };
export const forbiddenTimes = (date, settings) => {
  const times = prayerTimesOn(date, settings);
  if (!times) return [];
  const minute = (at) => Math.floor(at / 60000) * 60000;
  const [sunrise, dhuhr, sunset, maghrib] = [times.sunrise, times.dhuhr, times.sunset, times.maghrib].map((at) => minute(at.getTime()));
  return [
    { id: 'sunrise', from: sunrise, to: sunrise + NAHY.sunrise * 60000 },
    { id: 'zenith', from: dhuhr - NAHY.zenith * 60000, to: dhuhr },
    // Some methods put Maghrib a few minutes after sunset.
    { id: 'sunset', from: sunset - NAHY.sunset * 60000, to: Math.max(sunset, maghrib) },
  ];
};

// How far into the day it is in a time zone: 0 at midnight, 0.5 at noon.
export const dayFraction = (at, timeZone) => {
  const parts = new Intl.DateTimeFormat('en-u-nu-latn', { timeZone, hourCycle: 'h23', hour: 'numeric', minute: 'numeric', second: 'numeric' }).formatToParts(at);
  const get = (type) => Number(parts.find((p) => p.type === type).value);
  return (get('hour') * 3600 + get('minute') * 60 + get('second')) / 86400;
};

// Time left as h:mm:ss, in the reader's digits.
export const formatCountdown = (ms, language) => {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  const digits = (n, length) => formatNumber(n, language, { minimumIntegerDigits: length });
  return [digits(Math.floor(seconds / 3600), 1), digits(Math.floor(seconds / 60) % 60, 2), digits(seconds % 60, 2)].join(':');
};

// The next of the five prayers after `now`: { id, at, date }, or null without a city.
export const nextPrayer = (now, settings) => {
  const city = cityFor(settings.city);
  if (!city) return null;
  const today = dateIn(now, city.timeZone);
  for (const date of [today, addDays(today, 1)]) {
    const times = prayerTimesOn(date, settings);
    const id = PRAYERS.find((p) => times[p] > now);
    if (id) return { id, at: times[id], date };
  }
  return null;
};

// The prayer whose time it is: { id, date, until: Date }, or null between prayers.
export const currentPrayer = (now, settings) => {
  const city = cityFor(settings.city);
  if (!city) return null;
  const today = dateIn(now, city.timeZone);
  // Isha can last past 12 am, so yesterday counts too.
  for (const date of [addDays(today, -1), today]) {
    const arc = clockArcs(date, settings).find(({ from, to }) => from <= now && now < to);
    if (arc) return { id: arc.id, date, until: new Date(arc.to) };
  }
  return null;
};

// What the clock counts down: the time left for the current prayer or, between
// prayers and for those who chose so, until the next one is due.
// { id, date, isNow, until: Date }, or null without a city.
export const clockPrayer = (now, settings) => {
  const current = settings.clock === 'next' ? null : currentPrayer(now, settings);
  if (current) return { ...current, isNow: true };
  const next = nextPrayer(now, settings);
  return next && { id: next.id, date: next.date, isNow: false, until: next.at };
};

export const formatPrayerTime = (at, language, timeZone) =>
  formatTime(at, language, timeZone);

export const formatTimeRange = ({ from, to }, language, timeZone) =>
  formatTimeSpan(new Date(from), new Date(to), language, timeZone);

const NAME_KEYS = {
  fajr: 'dashboard.salahFajr', sunrise: 'prayer.sunrise', dhuhr: 'dashboard.salahDhuhr',
  asr: 'dashboard.salahAsr', maghrib: 'dashboard.salahMaghrib', isha: 'dashboard.salahIsha',
};
export const prayerName = (id, t) => t(NAME_KEYS[id]);
export const cityName = (city, language) => city.names[language] || city.names.en;
