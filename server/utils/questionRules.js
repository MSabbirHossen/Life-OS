// Which question the journal asks on a day. Fixed rules, never an AI call: the
// same day with the same calendar and entries always gives the same question.
// The first rule that has a question wins:
//
//  1. kept      the question this day's entry already answers
//  2. event     an exam, interview, trip … tomorrow, or one that ends today
//  3. special   Ramadan, Eid, Arafah, Ashura, the end of a month or a year
//  4. hardDays  two of the last three entries were tired or annoyed
//  5. week      Friday looks back on the week
//  6. mood      a question that fits the last mood
//  7. plan      did the plan from the last entry work out?
//  8. area      one of the areas of life written about least in 30 days
//  9. turn      the next question in turn
//
// Rules 4 to 9 leave out what was asked lately. After a low mood, the questions
// that ask about faults wait. scripts/journal/README.md explains the choices.
import { AREA_IDS, areaOfQuestion, dayNumber, isWeekDay, questionById, questionByText, questionsInTurn } from './journalLibrary.js';

const DAY_MS = 86400000;
const shift = (date, days) => new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);

/** How far back the entries are needed. */
export const LOOK_BACK_DAYS = 90;
export const entriesFrom = (date) => shift(date, -LOOK_BACK_DAYS);

// ---------------------------------------------------------------- special days

const hijri = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'numeric', timeZone: 'UTC' });

// Month/day in the Umm al-Qura calendar. Where the moon is sighted, the month often
// starts a day later, so each of these is a day on which the question fits both ways.
const HIJRI_DAYS = {
  '1/2': 'hijriYear',
  '1/8': 'ashura',
  '8/25': 'ramadanSoon',
  '9/2': 'ramadanStart',
  '9/20': 'ramadanLastTen',
  '9/28': 'ramadanEnd',
  '10/2': 'eid',
  '12/2': 'dhulHijjah',
  '12/8': 'arafah',
  '12/11': 'eid',
};

export const specialDay = (date) => {
  const parts = hijri.formatToParts(new Date(`${date}T00:00:00Z`));
  const get = (type) => parseInt(parts.find((p) => p.type === type)?.value, 10);
  const known = HIJRI_DAYS[`${get('month')}/${get('day')}`];
  if (known) return known;
  if (date.endsWith('-12-31')) return 'yearEnd';
  if (date.endsWith('-01-01')) return 'yearStart';
  return shift(date, 1).endsWith('-01') ? 'monthEnd' : undefined;
};

// --------------------------------------------------------------------- events

// The first kind with a word in the title wins, so "blood test" is no exam.
// Bangla words may go on ("পরীক্ষার"), Arabic ones may start with "ال" or "و".
// NFC, so that a letter typed in either of its spellings still matches.
const KINDS = [
  ['doctor', 'doctor|dentist|hospital|clinic|check-?up|blood test', 'ডাক্তার|হাসপাতাল|ক্লিনিক|রক্ত পরীক্ষা', 'طبيب|مستشفى|عيادة|تحليل دم'],
  ['interview', 'interview|viva', 'ইন্টারভিউ|সাক্ষাৎকার|ভাইভা', 'مقابلة'],
  ['exam', 'exam|examination|test|quiz|quizze|midterm', 'পরীক্ষা|কুইজ', 'امتحان|اختبار'],
  ['deadline', 'deadline|due|submission', 'ডেডলাইন|জমা(?!দি)|শেষ তারিখ', 'موعد نهائي|آخر موعد|تسليم'],
  ['trip', 'trip|flight|travel|journey|umrah|hajj', 'সফর|ভ্রমণ|ফ্লাইট|উমরাহ|ওমরাহ', 'سفر|رحلة|عمرة'],
  ['family', 'wedding|nikah|walima|birthday|anniversary|aqiqah|reunion|family', 'বিয়ে|বিবাহ|জন্মদিন|আকিকা|দাওয়াত|পরিবার', 'زفاف|زواج|عيد ميلاد|عقيقة|عائلة'],
  ['meeting', 'meeting', 'মিটিং|সভা|বৈঠক', 'اجتماع'],
].map(([kind, en, bn, ar]) => [kind, new RegExp(`(?<![\\p{L}\\p{M}])(?:(?:${en})s?(?![\\p{L}\\p{M}])|(?:${bn})|و?(?:ال)?(?:${ar}))`.normalize('NFC'), 'iu')]);
export const kindOf = (title = '') => KINDS.find(([, words]) => words.test(title.normalize('NFC')))?.[0];

const startsOn = (event, date) => {
  if (date < event.startDate || event.doneDates?.includes(date) || event.skipDates?.includes(date)) return false;
  if (event.repeatUntil && date > event.repeatUntil) return false;
  if (event.repeat === 'monthly') return date.slice(8) === event.startDate.slice(8);
  if (event.repeat === 'yearly') return date.slice(5) === event.startDate.slice(5);
  return date === event.startDate;
};

const endsOn = (event, date) => {
  let span = Math.round((Date.parse(event.endDate) - Date.parse(event.startDate)) / DAY_MS);
  // Until midnight means the day before.
  if (span && !event.allDay && event.endTime === '00:00') span -= 1;
  return startsOn(event, shift(date, -span));
};

const eventQuestion = (events, date) => {
  // Something that comes every day or week is no occasion.
  const known = events.filter((e) => !['daily', 'weekly'].includes(e.repeat)).map((event) => ({ event, kind: kindOf(event.title) })).filter((e) => e.kind);
  const first = (test) =>
    known.filter(({ event }) => test(event)).sort((a, b) => KINDS.findIndex(([k]) => k === a.kind) - KINDS.findIndex(([k]) => k === b.kind))[0];
  const before = first((event) => startsOn(event, shift(date, 1)));
  if (before) return { id: `on-${before.kind}Before`, reason: { rule: 'eventBefore', title: before.event.title } };
  const after = first((event) => endsOn(event, date));
  return after && { id: `on-${after.kind}After`, reason: { rule: 'eventAfter', title: after.event.title } };
};

// ---------------------------------------------------------------------- moods

const LOW = ['Frustrated', 'Tired'];
// Low moods first: when a day had several, they matter most.
const FOR_MOOD = {
  Frustrated: ['mindset-6', 'mindset-4', 'mindset-2', 'character-1'],
  Tired: ['health-3', 'mindset-3', 'health-6', 'discipline-4'],
  Happy: ['gratitude-2', 'gratitude-6', 'growth-5'],
  Productive: ['discipline-6', 'career-2', 'discipline-1'],
  Calm: ['gratitude-3', 'deen-5', 'gratitude-1'],
  Reflective: ['growth-4', 'growth-1', 'growth-2'],
};
const FOR_HARD_DAYS = ['on-hardDays', 'mindset-6', 'service-4'];
// About faults: not on top of a bad day.
const HARD = new Set(['deen-6', 'study-5', 'character-4', 'character-6', 'character-week-2', 'health-2', 'health-week-2', 'mindset-5', 'discipline-3']);

const isLow = (entry) => entry.moods.some((mood) => LOW.includes(mood));

// ---------------------------------------------------------------------- choice

const MOOD_DAYS = 3; // How long a mood or a plan still counts.
const MOOD_REST = 3; // Days before the next question about a mood.
const MOOD_AGAIN = 14; // Days before the same one.
const PLAN_REST = 7;
const ASK_AGAIN = 30;
const ASK_AGAIN_WEEK = 60;
const ENOUGH_ANSWERS = 5; // Below this, "written about least" says nothing.

/**
 * The question for `date` (YYYY-MM-DD) and why it was chosen.
 * `events`: calendar events around that day. `entries`: the journal of the last 90 days.
 */
export const pickQuestion = ({ date, events = [], entries = [] }) => {
  const own = entries.find((e) => e.date === date);
  const kept = (own?.promptAnswer?.trim() || own?.hasInk) && questionByText(own.promptQuestion);
  if (kept) return { ...kept, reason: { rule: 'kept' } };

  const chosen = (id, reason) => ({ ...questionById(id), reason });

  const event = eventQuestion(events, date);
  if (event) return chosen(event.id, event.reason);

  const special = specialDay(date);
  if (special) return chosen(`on-${special}`, { rule: 'special' });

  // From here on only what was written before this day counts, newest first.
  const past = entries.filter((e) => e.date < date).map((e) => ({ ...e, moods: e.moods || [] })).sort((a, b) => b.date.localeCompare(a.date));
  const since = (days) => shift(date, -days);
  const lastAsked = new Map();
  for (const e of past) {
    const id = questionByText(e.promptQuestion)?.id;
    if (id && !lastAsked.has(id)) lastAsked.set(id, e.date);
  }
  const askedWithin = (id, days) => (lastAsked.get(id) || '') >= since(days);

  const withMood = past.filter((e) => e.moods.length);
  const lastMood = withMood[0]?.date >= since(MOOD_DAYS) ? withMood[0] : undefined;
  const isDown = Boolean(lastMood && isLow(lastMood));
  const fits = (id) => !(isDown && HARD.has(id));
  // Rests after any question from `group`, so moods don't push out the other areas.
  const fromList = (ids, group = ids) => (group.some((id) => askedWithin(id, MOOD_REST)) ? undefined : ids.find((id) => !askedWithin(id, MOOD_AGAIN)));

  if (isDown && withMood.slice(0, 3).filter((e) => e.date >= since(7) && isLow(e)).length >= 2) {
    const id = fromList(FOR_HARD_DAYS);
    if (id) return chosen(id, { rule: 'hardDays' });
  }

  // The questions in turn from this day on; the first one that is not too recent.
  const inTurn = (every, days, test = () => true) => {
    const list = questionsInTurn(date, every).filter((q) => fits(q.id) && test(q));
    return list.find((q) => !askedWithin(q.id, days)) || list.reduce((a, b) => (lastAsked.get(b.id) < lastAsked.get(a.id) ? b : a));
  };

  if (isWeekDay(date)) return { ...inTurn('week', ASK_AGAIN_WEEK), reason: { rule: 'week' } };

  if (lastMood) {
    const mood = Object.keys(FOR_MOOD).find((m) => lastMood.moods.includes(m));
    const id = mood && fromList(FOR_MOOD[mood], Object.values(FOR_MOOD).flat());
    if (id) return chosen(id, { rule: 'mood', mood });
  }

  if (past.some((e) => e.date >= since(MOOD_DAYS) && e.notesForTomorrow?.trim()) && !askedWithin('on-planCheck', PLAN_REST)) {
    return chosen('on-planCheck', { rule: 'plan' });
  }

  const counts = Object.fromEntries(AREA_IDS.map((id) => [id, 0]));
  for (const e of past) {
    const area = e.date >= since(30) && e.promptAnswer?.trim() && areaOfQuestion(e.promptQuestion);
    if (area) counts[area] += 1;
  }
  const answers = Object.values(counts);
  if (answers.reduce((a, b) => a + b) >= ENOUGH_ANSWERS && Math.min(...answers) < Math.max(...answers)) {
    // The three quietest and any level with them take turns, so one area does not nag.
    const limit = Math.min([...answers].sort((a, b) => a - b)[2], Math.max(...answers) - 1);
    const quiet = AREA_IDS.filter((id) => counts[id] <= limit);
    const area = quiet[dayNumber(date) % quiet.length];
    return { ...inTurn('day', ASK_AGAIN, (q) => q.area === area), reason: { rule: 'area', area } };
  }

  return { ...inTurn('day', ASK_AGAIN), reason: { rule: 'turn' } };
};
