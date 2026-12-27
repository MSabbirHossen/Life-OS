// Finding a built-in food or exercise by what was typed, in any of the app's languages.

/** The text in small letters without marks and punctuation, with the given spellings made the same. */
export const plainText = (text, spellings = []) => {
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
  for (const [pattern, spelling] of spellings) out = out.replace(pattern, spelling);
  return out;
};

// Lower is better; null is no match.
const rank = ({ names, about }, query, words) => {
  if (names.includes(query)) return 0;
  if (names.some((n) => n.startsWith(query))) return 1;
  if (names.some((n) => ` ${n}`.includes(` ${query}`))) return 2;
  if (names.some((n) => words.every((w) => ` ${n}`.includes(` ${w}`)))) return 3;
  if (names.some((n) => words.every((w) => n.includes(w)))) return 4;
  return words.every((w) => about.includes(w)) ? 5 : null;
};

const shortest = (a, b) => a.name.length - b.name.length;

/** The items that match an already plain query, best first. Entries are { item, names, about }. */
export const findMatches = (entries, query, equal = shortest) => {
  const ranked = (q) => entries
    .map((entry) => ({ item: entry.item, score: rank(entry, q, q.split(' ')) }))
    .filter(({ score }) => score !== null);
  let found = ranked(query);
  if (!found.length && /[a-z]{2}s$/.test(query)) found = ranked(query.slice(0, -1)); // eggs -> egg
  // "cola" is not a search for chocolate: the middle of a word counts only when nothing fits better.
  if (found.some(({ score }) => score < 4)) found = found.filter(({ score }) => score !== 4);
  return found
    .sort((a, b) => a.score - b.score || equal(a.item, b.item))
    .map(({ item }) => item);
};
