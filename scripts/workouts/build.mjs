// Builds the exercise database the server and the app use, from the lists and source values in this folder.
//   node scripts/workouts/build.mjs          write the files
//   node scripts/workouts/build.mjs --check  only report whether they are up to date
import fs from 'node:fs';
import path from 'node:path';
import { QUICK_EXERCISES } from '../../server/config/workoutDataset.js';

const here = import.meta.dirname;
const root = path.resolve(here, '../..');
const json = (file) => JSON.parse(fs.readFileSync(path.join(here, file), 'utf8'));
const rows = (file) =>
  fs.readFileSync(path.join(here, file), 'utf8').split('\n').filter((l) => l && !l.startsWith('#')).map((l) => l.split('|'));
const list = (text) => (text ? text.split(',') : []);

const compendium = json('sources/compendium-2024.json');
const photos = json('photos.json');
const words = rows('words.txt');
const known = new Set(words.map(([en]) => en));

const slug = (name) =>
  name.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const exercise = ([name, bn, ar, muscles, alsoWorks, equipment, code], target, rest) => {
  const activity = compendium[code];
  if (!activity) throw new Error(`${name}: no activity ${code}`);
  const all = { muscles: list(muscles), alsoWorks: list(alsoWorks) };
  for (const word of [...all.muscles, ...all.alsoWorks, equipment]) {
    if (!known.has(word)) throw new Error(`${name}: "${word}" is not in words.txt`);
  }
  return { id: slug(name), name, bn, ar, target, ...rest, ...all, equipment, met: activity.met, ref: code };
};

const lifted = rows('strength.txt').map((row) =>
  exercise(row, 'Muscle', { trackingType: 'sets_reps', defaultSets: Number(row[7]), defaultReps: Number(row[8]), defaultWeight: Number(row[9]) }));
const timed = (file, target) =>
  rows(file).map((row) => exercise(row, target, { trackingType: 'duration', defaultDuration: Number(row[7]) }));

const exercises = [
  ...lifted,
  ...timed('strength-timed.txt', 'Muscle'),
  ...timed('cardio.txt', 'Cardio'),
  ...timed('sports.txt', 'Sports'),
  ...timed('flexibility.txt', 'Flexibility'),
];

for (const key of ['id', 'name', 'bn', 'ar']) {
  const seen = new Map();
  for (const e of exercises) {
    if (!e[key]) throw new Error(`${e.name}: ${key} is missing`);
    if (seen.has(e[key])) throw new Error(`${key} "${e[key]}" is used by both ${seen.get(e[key])} and ${e.name}`);
    seen.set(e[key], e.name);
  }
}
for (const e of exercises) if (!photos[e.id]) throw new Error(`${e.name} has no picture`);
for (const id of Object.keys(photos)) if (!exercises.some((e) => e.id === id)) throw new Error(`Photo ${id} has no exercise`);

const lines = (items) => `[\n${items.map((item) => JSON.stringify(item)).join(',\n')}\n]`;
const pairs = (items) => `{\n${items.map(([key, value]) => `  ${JSON.stringify(key)}: ${JSON.stringify(value)},`).join('\n')}\n}`;
const note = '// Made by scripts/workouts/build.mjs. Change the lists there, not this file.\n';

// Only what the app has to show next to a photo; photos.json keeps the full record.
const credit = (id) => {
  if (!photos[id]) return undefined;
  const { artist, licence, page, drawing } = photos[id];
  return { url: `/exercises/${id}.webp`, ...(drawing ? { drawing } : { artist, licence, page }) };
};

// The page shows these before the server has answered, and to guests.
const quick = QUICK_EXERCISES.map((id) => {
  const found = exercises.find((e) => e.id === id);
  if (!found) throw new Error(`Quick exercise ${id} is not in the list`);
  const { bn, ar, ...rest } = found;
  return { ...rest, photo: credit(id) };
});

const outputs = {
  'server/config/exerciseDatabase.js':
    `${note}export const EXERCISE_DATABASE = ${lines(exercises)};\n\n// English: [Bangla, Arabic]\nexport const EXERCISE_WORDS = ${pairs(words.map(([en, bn, ar]) => [en, [bn, ar]]))};\n`,
  'server/config/exercisePhotos.js': `${note}export const EXERCISE_PHOTOS = ${pairs(Object.keys(photos).map((id) => [id, credit(id)]))};\n`,
  'client/src/config/quickExercises.js': `${note}export const QUICK_EXERCISES = ${lines(quick)};\n`,
  'client/src/i18n/exerciseNames.js':
    `${note}// English: [Bangla, Arabic]\nexport const EXERCISE_NAMES = ${pairs(exercises.map((e) => [e.name, [e.bn, e.ar]]))};\n\n// Muscles and equipment\nexport const EXERCISE_WORDS = ${pairs(words.map(([en, bn, ar]) => [en, [bn, ar]]))};\n`,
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
const count = Object.entries(Object.groupBy(exercises, (e) => e.target)).map(([k, l]) => `${k} ${l.length}`).join(', ');
console.log(`${exercises.length} exercises (${count}); photos: ${Object.keys(photos).length}`);
process.exitCode = stale ? 1 : 0;
