import { JOURNAL_OCCASIONS, JOURNAL_QUESTIONS, JOURNAL_STEPS, RETIRED_QUESTIONS } from '../config/journalQuestions.js';
import { getFormattedDate } from './dateHelpers.js';

const shiftDate = (date, days) => {
  const [y, m, d] = date.split('-').map(Number);
  return getFormattedDate(new Date(y, m - 1, d + days));
};

export const AREAS = Object.keys(JOURNAL_STEPS);

const areaByQuestion = new Map([...Object.entries({ ...RETIRED_QUESTIONS, ...JOURNAL_OCCASIONS }), ...JOURNAL_QUESTIONS.map(({ question, area }) => [question, area])]);

/** The area of life a saved question is about. */
export const areaOf = (question) => areaByQuestion.get(question);

/** The plan an answer to this question ends with: what to do next, and when. */
export const stepOf = (question) => JOURNAL_STEPS[areaOf(question)];

/** Any question but the one that is showing, from one area or about the day. */
export const otherQuestion = (current, area) => {
  const others = JOURNAL_QUESTIONS.filter((q) => q.question !== current && (area ? q.area === area : q.every === 'day'));
  return others[Math.floor(Math.random() * others.length)].question;
};

/** How many questions of each area were answered in the 30 days up to `date`. */
export const answersByArea = (entries, date = getFormattedDate()) => {
  const from = shiftDate(date, -29);
  const counts = Object.fromEntries(AREAS.map((area) => [area, 0]));
  for (const entry of entries) {
    const area = areaOf(entry.promptQuestion);
    if (area && entry.promptAnswer?.trim() && entry.date >= from && entry.date <= date) counts[area] += 1;
  }
  return counts;
};

/** The newest entry with a plan from the week before `date`, to look back on. */
export const lastPlan = (entries, date = getFormattedDate()) => {
  const from = shiftDate(date, -7);
  return entries
    .filter((entry) => entry.notesForTomorrow?.trim() && entry.date >= from && entry.date < date)
    .reduce((newest, entry) => (!newest || entry.date > newest.date ? entry : newest), null);
};

/** Why the server chose a question, in the reader's words; '' when there is nothing to say. */
export const whyText = (reason, { t, name }) => {
  const { rule, title, mood, area } = reason || {};
  if (!['eventBefore', 'eventAfter', 'week', 'hardDays', 'mood', 'plan', 'area'].includes(rule)) return '';
  // The marks keep a title in another script from mixing up the sentence.
  const value = title ? `\u2068${title}\u2069` : mood ? t(`journal.moods.${mood}`, mood) : name(area);
  return t(`journal.why.${rule}`).replace('{value}', () => value);
};
