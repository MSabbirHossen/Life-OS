// The built-in foods: Bangladeshi, Saudi and fast food from official tables, and everyday staples.
import { FOOD_DATABASE } from '../config/foodDatabase.js';
import { FOOD_PHOTOS } from '../config/foodPhotos.js';

export const CUISINES = ['bangladeshi', 'saudi', 'fast-food', 'everyday'];

const round1 = (n) => Math.round(n * 10) / 10;
const isPer100 = (unit) => ['gram', 'g', 'ml'].includes(unit);

export const slugOf = (name) =>
  name.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const MACROS = ['calories', 'protein', 'carbs', 'fat'];

// Adds what one serving or piece has, the values for the food's own unit, and its photo.
const complete = (food) => {
  const full = { ...food };
  for (const macro of MACROS) {
    const round = macro === 'calories' ? Math.round : round1;
    full[`${macro}PerPiece`] = round((food[`${macro}Per100g`] * food.servingG) / 100);
    full[`${macro}PerUnit`] = full[macro + (isPer100(food.unit) ? 'Per100g' : 'PerPiece')];
  }
  const photo = FOOD_PHOTOS[food.id];
  if (photo) full.photo = { url: `/foods/${food.id}.webp`, ...photo };
  return full;
};

export const FOOD_LIBRARY = FOOD_DATABASE.map(complete);

const byId = new Map(FOOD_LIBRARY.map((f) => [f.id, f]));
export const foodById = (id) => byId.get(id);
export const foodByName = (name) => byId.get(slugOf(String(name ?? '')));

// Spellings that people type for the same food.
const SPELLINGS = [
  [/\bbir+[iy]+[ay]*ni\b/g, 'biryani'],
  [/\b(kabsah|kabsa|kapsa|machboos)\b/g, 'kabsa'],
  [/\b(sing[ah]*ra|shing[ah]*ra)\b/g, 'shingara'],
  [/\b(fu[cs]h?ka|phuchka|pani ?puri|golgappa)\b/g, 'fuchka'],
  [/\b(shawerma|shwarma|shaorma|sharma|shawurma)\b/g, 'shawarma'],
  [/\b(khichdi|khichri|khichury)\b/g, 'khichuri'],
  [/\b(paratha|parata|parotta)\b/g, 'porota'],
  [/\b(hilsha|elish|ilisha)\b/g, 'ilish'],
  [/\b(pulao|pilaf|pulau)\b/g, 'polao'],
  [/\b(rasgulla|rosogolla|rasagola)\b/g, 'roshogolla'],
  [/\b(jalebi|jilebi)\b/g, 'jilapi'],
  [/\b(donut|donuts)\b/g, 'doughnut'],
  [/\b(coke|coca[ -]?cola|pepsi)\b/g, 'cola'],
  [/\b(knafeh|kunafa|kanafeh|konafa)\b/g, 'kunafah'],
  [/\b(saleeq|saliq)\b/g, 'saleeg'],
];

const plain = (text) => {
  let out = String(text ?? '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\u064B-\u0652\u0640]/g, '') // Arabic vowel marks
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[’'ʼ]/g, '')
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ')
    .trim();
  for (const [pattern, spelling] of SPELLINGS) out = out.replace(pattern, spelling);
  return out;
};

const INDEX = FOOD_LIBRARY.map((food) => ({
  food,
  names: [food.name, food.bn, food.ar].filter(Boolean).map(plain),
  category: plain(`${food.category} ${food.cuisine}`),
}));

// Lower is better; null is no match.
const rank = ({ names, category }, query, words) => {
  if (names.includes(query)) return 0;
  if (names.some((n) => n.startsWith(query))) return 1;
  if (names.some((n) => ` ${n}`.includes(` ${query}`))) return 2;
  if (names.some((n) => words.every((w) => ` ${n}`.includes(` ${w}`)))) return 3;
  if (names.some((n) => words.every((w) => n.includes(w)))) return 4;
  return words.every((w) => category.includes(w)) ? 5 : null;
};

export const searchLibrary = (text, { cuisine, limit = 10, offset = 0 } = {}) => {
  const query = plain(text);
  const pool = cuisine ? INDEX.filter(({ food }) => food.cuisine === cuisine) : INDEX;
  if (!query) return { total: pool.length, foods: pool.slice(offset, offset + limit).map(({ food }) => food) };
  const ranked = (q) => pool
    .map((entry) => ({ food: entry.food, score: rank(entry, q, q.split(' ')) }))
    .filter(({ score }) => score !== null);
  let found = ranked(query);
  if (!found.length && /[a-z]{2}s$/.test(query)) found = ranked(query.slice(0, -1)); // eggs -> egg
  // "cola" is not a search for chocolate: the middle of a word counts only when nothing fits better.
  if (found.some(({ score }) => score < 4)) found = found.filter(({ score }) => score !== 4);
  found
    .sort((a, b) => a.score - b.score || a.food.name.length - b.food.name.length);
  return { total: found.length, foods: found.slice(offset, offset + limit).map(({ food }) => food) };
};
