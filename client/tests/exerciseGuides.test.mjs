import test from 'node:test';
import assert from 'node:assert/strict';
import { EXERCISE_GUIDES, GUIDE_LINES, guideFor } from '../src/i18n/exerciseGuides.js';
import { en } from '../src/i18n/en.js';

const ids = Object.keys(EXERCISE_GUIDES);
const LATIN = /[A-Za-z0-9]/;

test('every shared line is written in all three languages', () => {
  for (const [code, texts] of Object.entries(GUIDE_LINES)) {
    assert.equal(texts.length, 3, code);
    assert.ok(texts.every(Boolean), code);
    assert.ok(!LATIN.test(texts[1] + texts[2]), code);
  }
});

test('every guide has steps, body positions, breathing and mistakes in each language', () => {
  for (const id of ids) {
    const codes = EXERCISE_GUIDES[id][0].split(' ');
    assert.deepEqual(codes.filter((c) => !GUIDE_LINES[c]), [], id);
    assert.equal(codes.filter((c) => c[0] === 'i').length, 1, `${id}: one line on breathing`);
    for (const language of ['en', 'bn', 'ar']) {
      const guide = guideFor(id, language);
      assert.equal(guide.steps.length, 3, `${id} ${language}`);
      assert.ok(guide.steps.every((s) => s.trim()) && guide.breathing, `${id} ${language}`);
      assert.equal(guide.avoid.length, 3, id);
      assert.ok(guide.body.length >= 5, id);
      assert.equal(new Set(guide.body.map((b) => b.part)).size, guide.body.length, `${id}: a part of the body only once`);
      assert.ok(guide.body.every((b) => en.exerciseGuide[b.part]), id);
      if (language !== 'en') assert.ok(!LATIN.test(guide.steps.join('')), `${id} ${language}`);
    }
  }
});

test('no line is left unused, and an unknown exercise has no guide', () => {
  const used = new Set(ids.flatMap((id) => EXERCISE_GUIDES[id][0].split(' ')));
  assert.deepEqual(Object.keys(GUIDE_LINES).filter((c) => !used.has(c)), []);
  assert.equal(guideFor('my-own-exercise', 'en'), null);
  assert.equal(guideFor('constructor', 'en'), null);
});
