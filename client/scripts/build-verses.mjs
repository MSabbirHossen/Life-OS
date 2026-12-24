// Builds the Quran and hadith texts the app ships with (public/verses) and
// src/config/verseIndex.js. Only needed again if a source changes:
//   node scripts/build-verses.mjs <folder with the downloaded files>
// Files, from https://cdn.jsdelivr.net/gh/fawazahmed0/{quran,hadith}-api@1/editions/:
//   {eng-ummmuhammad,ben-muhiuddinkhan,ben-abubakrzakaria}.min.json
//   {ara,eng,ben}-{bukhari,muslim}.min.json
// and from https://api.quran.com/api/v4: quran/verses/uthmani saved as
// qurancom-uthmani.json, chapters as qurancom-chapters.json.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const from = process.argv[2];
if (!from) throw new Error('Give the folder with the downloaded files.');
const CHUNK = 100;
const out = new URL('../public/verses/', import.meta.url).pathname;
const read = (name) => JSON.parse(readFileSync(join(from, name), 'utf8'));
const tidy = (s = '') => s.replace(/[\u200e\u200f\u00ad]/g, '').replace(/\s+/g, ' ').trim();

const write = (source, items) => {
  mkdirSync(join(out, source), { recursive: true });
  for (let i = 0; i < items.length; i += CHUNK) {
    writeFileSync(join(out, source, `${i / CHUNK}.json`), JSON.stringify(items.slice(i, i + CHUNK)));
  }
  return items.length;
};

const quran = () => {
  const [en, khan, zakaria] = ['eng-ummmuhammad', 'ben-muhiuddinkhan', 'ben-abubakrzakaria'].map((n) => read(`${n}.min.json`).quran);
  return read('qurancom-uthmani.json').verses.map((v, i) => {
    const [surah, ayah] = v.verse_key.split(':').map(Number);
    for (const x of [en[i], khan[i], zakaria[i]]) {
      if (x.chapter !== surah || x.verse !== ayah) throw new Error(`Verses out of step at ${v.verse_key}`);
    }
    // Zakaria's text has numbers of footnotes that are not included: [১]
    const plain = tidy(zakaria[i].text.replace(/\s*\[[\s\u200c]*[০-৯]+[\s।]*\]?/g, '')).replace(/ ([,;।])/g, '$1');
    return { s: surah, a: ayah, ar: tidy(v.text_uthmani), en: tidy(en[i].text), bn: [tidy(khan[i].text), plain] };
  });
};

// Entries that only point to another narration say nothing on their own.
const POINTER = {
  bukhari: (s) => s.length < 130 && /see (translation|previous)|^see hadith|as above|above mentioned statement|same as no|same as above|as (hadith )?no\. \d/i.test(s),
  muslim: (s) => s.length < 220 && /(same|another|other|different) (chain|authorit)|chains? of (transmitters|narrators)|hadith like this|like this hadith|same hadith|sa(id|ying) like this|^this hadith (has been|is) (transmitted|narrated|reported)|^\S+( \S+){0,4} reported the same from/i.test(s),
};
// 863.04 is 863d in the usual numbering of Muslim; Bukhari's 402.2 is the
// second narration under 402.
const number = (source, n) => {
  const [whole, part] = String(n).split('.');
  if (!part) return whole;
  return source === 'muslim' ? whole + String.fromCharCode(96 + Number(part)) : `${whole} (${Number(part)})`;
};

const hadith = (source) => {
  const [ar, en, bn] = ['ara', 'eng', 'ben'].map((l) => new Map(read(`${l}-${source}.min.json`).hadiths.map((h) => [h.hadithnumber, h])));
  const left = { empty: 0, pointer: 0, unnumbered: 0, damagedArabic: 0 };
  const items = [];
  for (const [key, h] of ar) {
    const text = { ar: tidy(h.text), en: tidy(en.get(key)?.text), bn: tidy(bn.get(key)?.text) };
    // A few Arabic texts have unreadable characters: leave that text out.
    if (text.ar.includes('\ufffd')) { text.ar = ''; left.damagedArabic += 1; }
    if (/^empty$/i.test(text.en)) text.en = '';
    if (!text.en && !text.bn && !text.ar) left.empty += 1;
    else if (POINTER[source](text.en)) left.pointer += 1;
    else if (!h.arabicnumber) left.unnumbered += 1;
    else {
      items.push({
        n: number(source, h.arabicnumber),
        // Not every hadith has a known place in its book.
        ...(h.reference.book && h.reference.hadith ? { b: h.reference.book, h: h.reference.hadith } : {}),
        ...Object.fromEntries(Object.entries(text).filter(([, v]) => v)),
      });
    }
  }
  console.log(source, 'kept', items.length, 'left out', left);
  return items;
};

rmSync(out, { recursive: true, force: true });
const sizes = { quran: write('quran', quran()), bukhari: write('bukhari', hadith('bukhari')), muslim: write('muslim', hadith('muslim')) };
const chapters = read('qurancom-chapters.json').chapters;
const books = Object.fromEntries(['bukhari', 'muslim'].map((s) => [s, Object.values(read(`eng-${s}.min.json`).metadata.sections).map(tidy)]));
writeFileSync(new URL('../src/config/verseIndex.js', import.meta.url), `// Made by scripts/build-verses.mjs. Do not edit.
export const CHUNK = ${CHUNK};
export const SIZES = ${JSON.stringify(sizes)};
export const SURAHS = {
  en: ${JSON.stringify(chapters.map((c) => c.name_simple))},
  ar: ${JSON.stringify(chapters.map((c) => c.name_arabic))},
};
export const BOOKS = ${JSON.stringify(books, null, 2)};
`);
console.log(sizes);
