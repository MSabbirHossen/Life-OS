// Builds the food database the server and the app use, from the catalogues and source values in this folder.
//   node scripts/foods/build.mjs          write the files
//   node scripts/foods/build.mjs --check  only report whether they are up to date
import fs from 'node:fs';
import path from 'node:path';
import { QUICK_FOODS } from '../../server/config/nutritionDataset.js';

const here = import.meta.dirname;
const root = path.resolve(here, '../..');
const json = (file) => JSON.parse(fs.readFileSync(path.join(here, file), 'utf8'));
const rows = (file) =>
  fs.readFileSync(path.join(here, file), 'utf8').split('\n').filter((l) => l && !l.startsWith('#')).map((l) => l.split('|'));

const sfda = json('sources/sfda-2026.json');
const fctb = json('sources/bangladesh-fct-2013.json');
const dhaka = json('sources/dhaka-university-2026.json');
const usda = { ...json('sources/usda-fndds-2021-2023.json'), ...json('sources/usda-sr-legacy-2018.json') };
const photos = fs.existsSync(path.join(here, 'photos.json')) ? json('photos.json') : {};

// Where a printed value cannot be right, with the reason.
const CORRECTIONS = {
  // Printed as 16 kJ and 477 kcal. The macros give 114 kcal, which is 477 kJ: the two units were swapped.
  157: { kcal: 114 },
};

const round1 = (n) => Math.round(n * 10) / 10;
export const slug = (name) =>
  name.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const food = ({ en, bn, ar, cuisine, category, unit = 'gram', serving, values, source, ref }) => {
  const id = slug(en);
  return {
    id, name: en, bn, ar, cuisine, category, unit, servingG: serving,
    caloriesPer100g: Math.round(values.kcal),
    proteinPer100g: round1(values.protein),
    carbsPer100g: round1(values.carbs),
    fatPer100g: round1(values.fat),
    source, ref,
  };
};

// The book gives each recipe's total energy and how many adults it feeds.
const saudiServing = (v) => {
  const grams = (v.recipeKcal / v.kcal) * 100 / v.adults;
  return Math.min(500, Math.max(150, Math.round(grams / 10) * 10));
};

const saudi = rows('saudi.txt').map(([page, en, bn, ar, category, grams]) => {
  const values = { ...sfda[page], ...CORRECTIONS[page] };
  return food({ en, bn, ar, cuisine: 'saudi', category, serving: Number(grams) || saudiServing(values), values, source: 'sfda', ref: `p. ${page}` });
});

const bangladeshi = rows('bangladeshi.txt').map(([code, en, bn, ar, category, grams, , unit]) =>
  food({
    en, bn, ar, cuisine: 'bangladeshi', category, unit, serving: Number(grams),
    values: fctb[code] || dhaka[code], source: fctb[code] ? 'fctb' : 'dhaka', ref: code,
  }));

const fastFood = rows('fast-food.txt').map(([id, en, bn, ar, category, grams, , unit]) =>
  food({
    en, bn, ar, cuisine: 'fast-food', category, unit: unit || 'piece', serving: Number(grams),
    values: usda[id], source: 'usda', ref: id,
  }));

const listed = rows('everyday.txt').map(([code, en, bn, ar, category, grams, unit]) =>
  food({
    en, bn, ar, cuisine: 'everyday', category, unit, serving: Number(grams),
    values: usda[code] || fctb[code], source: usda[code] ? 'usda' : 'fctb', ref: code,
  }));

const calculated = rows('calculated.txt').map(([en, bn, ar, cuisine, category, grams, unit, cooked, recipe]) => {
  const total = { kcal: 0, protein: 0, carbs: 0, fat: 0 };
  for (const part of recipe.split(' ')) {
    const [code, amount] = part.split('=');
    const raw = code.startsWith('f') ? usda[code.slice(1)] : fctb[code];
    if (!raw) throw new Error(`${en}: no values for ingredient ${code}`);
    for (const key of Object.keys(total)) total[key] += (raw[key] * Number(amount)) / 100;
  }
  const values = Object.fromEntries(Object.entries(total).map(([key, sum]) => [key, (sum / Number(cooked)) * 100]));
  return food({
    en, bn, ar, cuisine: { b: 'bangladeshi', s: 'saudi', f: 'fast-food', e: 'everyday' }[cuisine], category, unit, serving: Number(grams),
    values, source: 'calculated', ref: `${recipe.split(' ').length} ingredients`,
  });
});

const foods = [...bangladeshi, ...listed, ...calculated, ...saudi, ...fastFood];

for (const key of ['id', 'name', 'bn', 'ar']) {
  const seen = new Map();
  for (const f of foods) {
    if (!f[key]) throw new Error(`${f.name}: ${key} is missing`);
    if (seen.has(f[key])) throw new Error(`${key} "${f[key]}" is used by both ${seen.get(f[key])} and ${f.name}`);
    seen.set(f[key], f.name);
  }
}

const lines = (list) => `[\n${list.map((item) => JSON.stringify(item)).join(',\n')}\n]\n`;
const names = foods.map((f) => `  ${JSON.stringify(f.name)}: ${JSON.stringify([f.bn, f.ar])},`).join('\n');

// Only what the app has to show next to a photo; photos.json keeps the full record.
const credit = ({ artist, licence, page, similar }) => ({ artist, licence, page, ...(similar && { similar: true }) });
const without = foods.filter((f) => !photos[f.id]).map((f) => f.id);
if (without.length) throw new Error(`No photo in photos.json for: ${without.join(', ')}`);
const credits = Object.entries(photos).map(([id, p]) => `  ${JSON.stringify(id)}: ${JSON.stringify(credit(p))},`).join('\n');

// The page shows these before the server has answered, and to guests.
const quick = QUICK_FOODS.map((id) => {
  const f = foods.find((x) => x.id === id);
  if (!f) throw new Error(`Quick food ${id} is not in the list`);
  const values = {};
  for (const macro of ['calories', 'protein', 'carbs', 'fat']) {
    const per100 = f[`${macro}Per100g`];
    const perPiece = (macro === 'calories' ? Math.round : round1)((per100 * f.servingG) / 100);
    Object.assign(values, { [`${macro}Per100g`]: per100, [`${macro}PerPiece`]: perPiece, [`${macro}PerUnit`]: ['gram', 'ml'].includes(f.unit) ? per100 : perPiece });
  }
  const photo = photos[id] && { url: `/foods/${id}.webp`, ...credit(photos[id]) };
  return { name: f.name, category: f.category, unit: f.unit, servingG: f.servingG, ...values, table: f.source, photo };
});

const outputs = {
  'client/src/config/quickFoods.js': `// Made by scripts/foods/build.mjs. Change the catalogues there, not this file.\nexport const QUICK_FOODS = ${lines(quick).trim()};\n`,
  'server/config/foodPhotos.js': `// Made by scripts/foods/build.mjs from photos.json.\nexport const FOOD_PHOTOS = {\n${credits}\n};\n`,
  'server/config/foodDatabase.js': `// Made by scripts/foods/build.mjs. Change the catalogues there, not this file.\nexport const FOOD_DATABASE = ${lines(foods).trim()};\n`,
  'client/src/i18n/foodNames.js': `// Made by scripts/foods/build.mjs. Change the catalogues there, not this file.\n// English: [Bangla, Arabic]\nexport const FOOD_NAMES = {\n${names}\n};\n`,
};

const check = process.argv.includes('--check');
let stale = 0;
for (const [file, text] of Object.entries(outputs)) {
  const target = path.join(root, file);
  if (!check) fs.writeFileSync(target, text);
  else if (!fs.existsSync(target) || fs.readFileSync(target, 'utf8') !== text) {
    stale += 1;
    console.log(`Out of date: ${file}`);
  }
}
const count = (key) => Object.entries(Object.groupBy(foods, (f) => f[key])).map(([k, l]) => `${k} ${l.length}`).join(', ');
console.log(`${foods.length} foods (${count('cuisine')}); sources: ${count('source')}; photos: ${Object.keys(photos).length}`);
process.exitCode = stale ? 1 : 0;
