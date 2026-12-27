import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { parseAst } from 'vite';
import { en } from '../src/i18n/en.js';
import { bn } from '../src/i18n/bn.js';
import { ar } from '../src/i18n/ar.js';

const src = path.resolve(import.meta.dirname, '../src');
const code = fs
  .readdirSync(src, { recursive: true })
  .filter((file) => /\.jsx?$/.test(file) && !file.startsWith('i18n'))
  .map((file) => [file, fs.readFileSync(path.join(src, file), 'utf8')]);

const flat = (value, prefix = '') =>
  typeof value === 'string'
    ? { [prefix.slice(0, -1)]: value }
    : Object.assign({}, ...Object.entries(value).map(([k, v]) => flat(v, `${prefix}${k}.`)));

const texts = { en: flat(en), bn: flat(bn), ar: flat(ar) };
const withoutPlaceholders = (text) => text.replace(/\{\w+\}/g, '');

test('every text is in all three languages', () => {
  const keys = Object.keys(texts.en).sort();
  for (const language of ['bn', 'ar']) assert.deepEqual(Object.keys(texts[language]).sort(), keys, language);
});

test('Bangla and Arabic texts have no English letters or digits', () => {
  for (const language of ['bn', 'ar']) {
    const left = Object.entries(texts[language]).filter(([, text]) => /[A-Za-z0-9]/.test(withoutPlaceholders(text)));
    assert.deepEqual(left, [], language);
  }
});

test('no translation uses a placeholder the English text does not have', () => {
  for (const [key, text] of Object.entries(texts.en)) {
    for (const language of ['bn', 'ar']) {
      for (const [name] of texts[language][key].matchAll(/\{\w+\}/g)) {
        // "One goal" in English may still say the number in Bangla.
        if (/\{\w+\}/.test(text)) assert.ok(text.includes(name), `${language} ${key} ${name}`);
      }
    }
  }
});

test('every text the app asks for exists', () => {
  const missing = code.flatMap(([file, text]) =>
    [...text.matchAll(/\bt\('([\w.]+)'\)/g)].filter(([, key]) => !(key in texts.en)).map(([, key]) => `${file}: ${key}`),
  );
  assert.deepEqual(missing, []);
});

// The English wordmark, "life.os".
const AS_WRITTEN = ['life', 'os'];
const SPOKEN = ['aria-label', 'title', 'placeholder', 'alt', 'label', 'subtitle', 'hint'];

test('no page has words written straight into it', () => {
  const found = [];
  for (const [file, text] of code) {
    if (!file.endsWith('.jsx')) continue;
    const visit = (node) => {
      if (Array.isArray(node)) return node.forEach(visit);
      if (!node || typeof node !== 'object') return;
      const words =
        node.type === 'JSXText'
          ? node.value.trim()
          : node.type === 'JSXAttribute' && SPOKEN.includes(node.name.name) && node.value?.type === 'Literal'
            ? node.value.value
            : '';
      if (/\p{L}/u.test(words) && !AS_WRITTEN.includes(words)) found.push(`${file}: ${words}`);
      Object.values(node).forEach(visit);
    };
    visit(parseAst(text, { lang: 'jsx' }, file).body);
  }
  assert.deepEqual(found, []);
});
