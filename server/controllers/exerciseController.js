import { EXERCISE_WORDS } from '../config/exerciseDatabase.js';
import { TARGETS, exerciseById, searchExercises } from '../utils/exerciseLibrary.js';

const whole = (value, fallback, max) => Math.min(max, Math.max(0, Number.parseInt(value, 10) || fallback));

// GET /api/exercises?q=squat&target=Muscle&muscle=quads&equipment=barbell&limit=20&offset=0
export const listExercises = (req, res) => {
  const { q, target, muscle, equipment } = req.query;
  if (target && !TARGETS.includes(target)) {
    return res.status(400).json({ message: `target must be one of: ${TARGETS.join(', ')}` });
  }
  for (const [field, word] of Object.entries({ muscle, equipment })) {
    if (word && !(typeof word === 'string' && Object.hasOwn(EXERCISE_WORDS, word))) {
      return res.status(400).json({ message: `Unknown ${field}` });
    }
  }
  const text = typeof q === 'string' ? q.slice(0, 100) : '';
  res.set('Cache-Control', 'public, max-age=3600');
  res.json(searchExercises(text, { target, muscle, equipment, limit: whole(req.query.limit, 20, 100) || 20, offset: whole(req.query.offset, 0, 10_000) }));
};

// GET /api/exercises/push-ups
export const getExercise = (req, res) => {
  const exercise = exerciseById(req.params.id);
  if (!exercise) return res.status(404).json({ message: 'Exercise not found' });
  res.set('Cache-Control', 'public, max-age=3600');
  res.json(exercise);
};
