import { CUISINES, foodById, searchLibrary } from '../utils/foodLibrary.js';

const whole = (value, fallback, max) => Math.min(max, Math.max(0, Number.parseInt(value, 10) || fallback));

// GET /api/foods?q=biryani&cuisine=saudi&limit=20&offset=0
export const listFoods = (req, res) => {
  const { q, cuisine } = req.query;
  if (cuisine && !CUISINES.includes(cuisine)) {
    return res.status(400).json({ message: `cuisine must be one of: ${CUISINES.join(', ')}` });
  }
  const text = typeof q === 'string' ? q.slice(0, 100) : '';
  res.set('Cache-Control', 'public, max-age=3600');
  res.json(searchLibrary(text, { cuisine, limit: whole(req.query.limit, 20, 100) || 20, offset: whole(req.query.offset, 0, 10_000) }));
};

// GET /api/foods/kacchi-biryani
export const getFood = (req, res) => {
  const food = foodById(req.params.id);
  if (!food) return res.status(404).json({ message: 'Food not found' });
  res.set('Cache-Control', 'public, max-age=3600');
  res.json(food);
};
