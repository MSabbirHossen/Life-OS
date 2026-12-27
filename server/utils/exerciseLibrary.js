// The built-in exercises, with calorie values from the Compendium of Physical Activities.
import { EXERCISE_DATABASE, EXERCISE_WORDS } from '../config/exerciseDatabase.js';
import { EXERCISE_PHOTOS } from '../config/exercisePhotos.js';
import { findMatches, plainText } from './textSearch.js';
import { slugOf } from './foodLibrary.js';

export const TARGETS = ['Muscle', 'Cardio', 'Sports', 'Flexibility'];

export const EXERCISE_LIBRARY = EXERCISE_DATABASE.map((e) => (EXERCISE_PHOTOS[e.id] ? { ...e, photo: EXERCISE_PHOTOS[e.id] } : e));

const byId = new Map(EXERCISE_LIBRARY.map((e) => [e.id, e]));

// What older records call an exercise.
const OLD_IDS = {
  'pull-ups-chin-ups': 'pull-ups',
  'badminton-tennis': 'badminton',
  'outdoor-running': 'outdoor-running-6-mph-10-km-h',
  'stationary-cycling': 'stationary-cycling-moderate',
};

export const exerciseById = (id) => byId.get(id);
export const exerciseByName = (name) => {
  const id = slugOf(String(name ?? ''));
  return byId.get(OLD_IDS[id] ?? id);
};

// Words that people type for the same thing.
const SPELLINGS = [
  [/\bpress ?ups?\b/g, 'push ups'],
  [/\b(push|pull|chin|sit|step|muscle) ?ups?\b/g, '$1 ups'],
  [/\bbiceps\b/g, 'bicep'],
  [/\btricep\b/g, 'triceps'],
  [/\b(fly|flys|flies|flye)\b/g, 'flyes'],
  [/\b(bike|biking|bicycling)\b/g, 'cycling'],
  [/\b(skip|skipping)( rope)?\b/g, 'jump rope'],
  [/\b(ohp|military press)\b/g, 'shoulder press'],
  [/\brdl\b/g, 'romanian deadlift'],
  [/\bab\b/g, 'abs'],
  [/বাইক/g, 'সাইকেল'],
];
const plain = (text) => plainText(text, SPELLINGS);

const inAllLanguages = (word) => [word, ...EXERCISE_WORDS[word]].join(' ');

const INDEX = EXERCISE_LIBRARY.map((exercise) => ({
  item: exercise,
  names: [exercise.name, exercise.bn, exercise.ar].map(plain),
  about: plain([exercise.target, ...[...exercise.muscles, exercise.equipment].map(inAllLanguages)].join(' ')),
}));

// Words for a part of the body that has several muscles: English, Bangla, Arabic.
const BODY_PARTS = [
  [['leg', 'legs', 'পা', 'পায়ের', 'الساق', 'الساقين', 'الأرجل'], ['quads', 'hamstrings', 'glutes', 'calves', 'inner thighs']],
  [['back', 'পিঠ', 'পিঠের', 'الظهر', 'ظهر'], ['lats', 'upper back', 'lower back']],
  [['arm', 'arms', 'হাত', 'হাতের', 'الذراع', 'الذراعين'], ['biceps', 'triceps', 'forearms']],
  [['core', 'belly', 'পেটের', 'بطن'], ['abs', 'obliques']],
  [['shoulder', 'কাঁধের', 'الكتف', 'كتف'], ['shoulders']],
  [['বুকের', 'صدر'], ['chest']],
];
const musclesFor = new Map([
  ...[...new Set(EXERCISE_LIBRARY.flatMap((e) => e.muscles))].filter((m) => m !== 'full body')
    .flatMap((m) => [m, ...EXERCISE_WORDS[m]].map((word) => [plain(word), [m]])),
  ...BODY_PARTS.flatMap(([words, muscles]) => words.map((word) => [plain(word), muscles])),
]);

// The lists start with the best known exercises, so equal matches keep that order.
const position = new Map(EXERCISE_LIBRARY.map((e, i) => [e.id, i]));
const listed = (a, b) => position.get(a.id) - position.get(b.id);

const find = (pool, query) => {
  const muscles = musclesFor.get(query);
  const named = findMatches(pool, query, listed);
  if (!muscles) return named;
  // "chest" asks for exercises for the chest, not for those with the word in their name.
  const trains = pool.map(({ item }) => item).filter((e) => muscles.includes(e.muscles[0]))
    .sort((a, b) => muscles.indexOf(a.muscles[0]) - muscles.indexOf(b.muscles[0]) || listed(a, b));
  return [...new Set([...trains, ...named])];
};

export const searchExercises = (text, { target, muscle, equipment, limit = 10, offset = 0 } = {}) => {
  const query = plain(text);
  const pool = INDEX.filter(({ item }) =>
    (!target || item.target === target)
    && (!muscle || item.muscles.includes(muscle))
    && (!equipment || item.equipment === equipment));
  const found = query ? find(pool, query) : pool.map(({ item }) => item);
  return { total: found.length, exercises: found.slice(offset, offset + limit) };
};
