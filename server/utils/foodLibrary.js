// The built-in foods: Bangladeshi, Saudi and fast food from official tables, and everyday staples.
import { FOOD_DATABASE } from '../config/foodDatabase.js';
import { FOOD_PHOTOS } from '../config/foodPhotos.js';
import { findMatches, plainText } from './textSearch.js';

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

const plain = (text) => plainText(text, SPELLINGS);

const INDEX = FOOD_LIBRARY.map((food) => ({
  item: food,
  names: [food.name, food.bn, food.ar].filter(Boolean).map(plain),
  about: plain(`${food.category} ${food.cuisine}`),
}));

export const searchLibrary = (text, { cuisine, limit = 10, offset = 0 } = {}) => {
  const query = plain(text);
  const pool = cuisine ? INDEX.filter(({ item }) => item.cuisine === cuisine) : INDEX;
  const found = query ? findMatches(pool, query) : pool.map(({ item }) => item);
  return { total: found.length, foods: found.slice(offset, offset + limit) };
};
