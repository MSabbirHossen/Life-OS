import { JOURNAL_AREAS, JOURNAL_OCCASIONS, JOURNAL_QUESTIONS, RETIRED_QUESTIONS } from '../config/journalQuestions.js';

export const AREA_IDS = JOURNAL_AREAS.map((area) => area.id);
export const EVERY = ['day', 'week'];

const areaById = new Map(JOURNAL_AREAS.map((area) => [area.id, area]));
const withStep = (question) => ({ ...question, step: areaById.get(question.area).step });
const byId = new Map([...JOURNAL_QUESTIONS, ...JOURNAL_OCCASIONS].map((question) => [question.id, withStep(question)]));

export const questionById = (id) => byId.get(id);

// Entries keep the English text of their question.
const byText = new Map([...byId.values()].map((question) => [question.en, question]));
export const questionByText = (text) => byText.get(text);
export const areaOfQuestion = (text) => byText.get(text)?.area ?? RETIRED_QUESTIONS[text];

// One question from each area in turn, so that days in a row are about different
// parts of life and every area comes back before any question does.
const inTurn = (every) => {
  const lists = AREA_IDS.map((area) => JOURNAL_QUESTIONS.filter((q) => q.area === area && q.every === every));
  const rounds = Math.max(...lists.map((list) => list.length));
  return Array.from({ length: rounds }, (_, round) => lists.flatMap((list) => list[round] ?? [])).flat().map(withStep);
};
const DAILY = inTurn('day');
const WEEKLY = inTurn('week');

export const dayNumber = (date) => Math.max(0, Math.floor(Date.parse(`${date}T00:00:00Z`) / 86400000) || 0);

/** Fridays look back on the week. */
export const isWeekDay = (date) => dayNumber(date) % 7 === 1;

/** All questions about the day or the week, the one whose turn it is on `date` (YYYY-MM-DD) first. */
export const questionsInTurn = (date, every) => {
  const day = dayNumber(date);
  const fridays = Math.floor((day + 6) / 7); // Up to and with this day; 2 January 1970 was the first.
  const list = every === 'week' ? WEEKLY : DAILY;
  const start = Math.max(0, every === 'week' ? fridays - 1 : day - fridays) % list.length;
  return [...list.slice(start), ...list.slice(0, start)];
};

const matching = ({ q = '', area, every } = {}) => {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  return JOURNAL_QUESTIONS.filter((question) => {
    if ((area && question.area !== area) || (every && question.every !== every)) return false;
    const text = `${question.en} ${question.bn} ${question.ar}`.toLowerCase();
    return words.every((word) => text.includes(word));
  });
};

/** Any question that fits, but not the one with the id `not`. */
export const randomQuestion = ({ not, ...filter } = {}) => {
  const found = matching(filter).filter((question) => question.id !== not);
  return found.length ? withStep(found[Math.floor(Math.random() * found.length)]) : undefined;
};

export const searchQuestions = ({ limit = 20, offset = 0, ...filter } = {}) => {
  const found = matching(filter);
  return { total: found.length, areas: JOURNAL_AREAS, questions: found.slice(offset, offset + limit).map(withStep) };
};

/** The short form the app's own pages use: English, which they translate. */
export const asPrompt = ({ id, area, every, en, step, reason }) => ({ id, question: en, category: area, every, step: step.en, reason });
