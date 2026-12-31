import { pickQuestion } from '../utils/questionRules.js';
import { AREA_IDS, EVERY, questionById, randomQuestion, searchQuestions } from '../utils/journalLibrary.js';

const whole = (value, fallback, max) => Math.min(max, Math.max(0, Number.parseInt(value, 10) || fallback));
const isDay = (date) => typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(Date.parse(`${date}T00:00:00Z`));

// Says what is wrong with ?area= and ?every=, if anything.
const wrongFilter = ({ area, every }) => {
  if (area !== undefined && !AREA_IDS.includes(area)) return `area must be one of: ${AREA_IDS.join(', ')}`;
  if (every !== undefined && !EVERY.includes(every)) return `every must be one of: ${EVERY.join(', ')}`;
  return null;
};

// GET /api/journal-questions?q=salah&area=deen&every=week&limit=20&offset=0
export const listQuestions = (req, res) => {
  const { q, area, every } = req.query;
  const wrong = wrongFilter(req.query);
  if (wrong) return res.status(400).json({ message: wrong });
  res.set('Cache-Control', 'public, max-age=3600');
  res.json(
    searchQuestions({
      q: typeof q === 'string' ? q.slice(0, 100) : '',
      area,
      every,
      limit: whole(req.query.limit, 20, 100) || 20,
      offset: whole(req.query.offset, 0, 10_000),
    })
  );
};

// GET /api/journal-questions/today?date=2026-12-30
// The same for everyone, so by the date alone. /api/journal/question knows the person.
export const getTodaysQuestion = (req, res) => {
  const { date } = req.query;
  // The day is the reader's own: the server's may already be tomorrow or still yesterday.
  if (!isDay(date)) return res.status(400).json({ message: 'date must be YYYY-MM-DD' });
  res.set('Cache-Control', 'public, max-age=3600');
  res.json({ date, ...pickQuestion({ date }) });
};

// GET /api/journal-questions/random?area=study&every=day&not=study-1
export const getRandomQuestion = (req, res) => {
  const { area, every, not } = req.query;
  const wrong = wrongFilter(req.query);
  if (wrong) return res.status(400).json({ message: wrong });
  res.set('Cache-Control', 'no-store');
  res.json(randomQuestion({ area, every, not }));
};

// GET /api/journal-questions/deen-1
export const getQuestion = (req, res) => {
  const question = questionById(req.params.id);
  if (!question) return res.status(404).json({ message: 'Question not found' });
  res.set('Cache-Control', 'public, max-age=3600');
  res.json(question);
};
