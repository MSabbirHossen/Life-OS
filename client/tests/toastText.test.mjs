import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { en } from '../src/i18n/en.js';
import { bn } from '../src/i18n/bn.js';
import { ar } from '../src/i18n/ar.js';

const files = ['pages', 'components', 'utils'].flatMap((dir) => {
  const base = new URL(`../src/${dir}/`, import.meta.url);
  return readdirSync(base).filter((f) => /\.jsx?$/.test(f)).map((f) => readFileSync(new URL(f, base), 'utf8'));
});
const code = files.join('\n');
const slug = (name) => name.toLowerCase().replace(/\s+(\w)/g, (_, c) => c.toUpperCase());

test('every message has the same keys in all languages', () => {
  for (const dict of [bn, ar]) {
    assert.deepEqual(Object.keys(dict.toast), Object.keys(en.toast));
    assert.deepEqual(Object.keys(dict.toast.items), Object.keys(en.toast.items));
  }
  for (const dict of [en, bn, ar]) {
    for (const key of ['created', 'updated', 'deleted']) assert.match(dict.toast[key], /\{item\}/);
  }
});

test('every message and item name used in the app is translated', () => {
  const keys = [...code.matchAll(/'toast\.(\w+)'/g)].map((m) => m[1]);
  const names = [...code.matchAll(/notify(?:Created|Updated|Deleted)\('([^']+)'/g)].map((m) => slug(m[1]));
  assert.ok(keys.length && names.length);
  for (const key of keys) assert.ok(en.toast[key], `toast.${key}`);
  for (const name of [...names, 'weeklyReview', 'monthlyReview']) assert.ok(en.toast.items[name], `toast.items.${name}`);
});
