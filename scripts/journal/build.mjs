// Writes the journal questions into the server and the client, from questions.mjs.
//   node scripts/journal/build.mjs           write the files
//   node scripts/journal/build.mjs --check   only say which are out of date
import fs from 'node:fs';
import path from 'node:path';
import { AREAS, RETIRED } from './questions.mjs';

const root = path.resolve(import.meta.dirname, '../..');
const areas = Object.entries(AREAS);

const questions = areas.flatMap(([area, { day, week }]) =>
  Object.entries({ day, week }).flatMap(([every, list]) =>
    list.map(([en, bn, ar], i) => ({ id: `${area}-${every === 'week' ? 'week-' : ''}${i + 1}`, area, every, en, bn, ar }))
  )
);

const names = [...areas.flatMap(([, { name, step }]) => [name, step]), ...questions.map(({ en, bn, ar }) => [en, bn, ar]), ...RETIRED.map(([, ...texts]) => texts)];
for (const texts of names) if (texts.length !== 3 || texts.some((text) => !text?.trim())) throw new Error(`Needs three languages: ${texts[0]}`);
const twice = names.map(([en]) => en).filter((en, i, all) => all.indexOf(en) !== i);
if (twice.length) throw new Error(`Listed twice: ${twice.join(' | ')}`);

const json = JSON.stringify;
const list = (items) => `[\n${items.map((item) => `  ${json(item)},`).join('\n')}\n]`;
const table = (rows) => `{\n${rows.map(([key, value]) => `  ${json(key)}: ${json(value)},`).join('\n')}\n}`;
const three = ([en, bn, ar]) => ({ en, bn, ar });
const note = '// Made by scripts/journal/build.mjs. Change questions.mjs there, not this file.\n';

const outputs = {
  'server/config/journalQuestions.js': `${note}export const JOURNAL_AREAS = ${list(areas.map(([id, { name, step }]) => ({ id, name: three(name), step: three(step) })))};\n\nexport const JOURNAL_QUESTIONS = ${list(questions)};\n`,
  'client/src/config/journalQuestions.js': `${note}// The plan each area ends with, in the order the areas are shown.\nexport const JOURNAL_STEPS = ${table(areas.map(([id, { step }]) => [id, step[0]]))};\n\nexport const JOURNAL_QUESTIONS = ${list(questions.map(({ en, area, every }) => ({ question: en, area, every })))};\n\n// No longer asked, but still in older entries: question to area.\nexport const RETIRED_QUESTIONS = ${table(RETIRED.map(([area, en]) => [en, area]))};\n`,
  'client/src/i18n/journalNames.js': `${note}// English: [Bangla, Arabic]\nexport const JOURNAL_NAMES = ${table(names.map(([en, bn, ar]) => [en, [bn, ar]]))};\n`,
};

const check = process.argv.includes('--check');
for (const [file, text] of Object.entries(outputs)) {
  const target = path.join(root, file);
  if (!check) fs.writeFileSync(target, text);
  else if (!fs.existsSync(target) || fs.readFileSync(target, 'utf8') !== text) {
    process.exitCode = 1;
    console.log(`Out of date: ${file}`);
  }
}
console.log(`${questions.length} questions in ${areas.length} areas, ${RETIRED.length} retired`);
