import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { MAX_INK, decodeInk, encodeInk, inkRange, strokeLength, strokeTouches, withQuestion } from '../src/utils/ink.js';

const stroke = { color: 'blue', size: 4, points: [10, 20, 0.5, 30.25, 40.5, 0.62, 28, 400, 1] };

test('ink is the same after saving and loading', () => {
  assert.deepEqual(decodeInk(encodeInk([stroke, { ...stroke, color: 'red', points: [1, 2, 0.3] }])), [stroke, { ...stroke, color: 'red', points: [1, 2, 0.3] }]);
});

test('small differences do not add up along a long line', () => {
  const points = Array.from({ length: 3000 }, (_, i) => (i % 3 === 2 ? 0.333 : i * 0.3337));
  const loaded = decodeInk(encodeInk([{ ...stroke, points }]))[0].points;
  points.forEach((value, i) => assert.ok(Math.abs(value - loaded[i]) <= 0.126, `${i}`));
});

test('an empty page is empty text, and broken ink is an empty page', () => {
  assert.equal(encodeInk([]), '');
  for (const text of ['', undefined, 'x', '{}', '{"v":2,"s":[]}', '{"v":1,"s":[["blue",4,[1,2]],["blue",4,["a",1,1]]]}', '{"v":1,"s":[1]}']) assert.deepEqual(decodeInk(text), []);
  assert.equal(decodeInk('{"v":1,"s":[["toString",4,[1,2,3]]]}')[0].color, 'black');
});

test('the length of the strokes tells how long the saved text is', () => {
  const strokes = [stroke, stroke, stroke];
  const sum = strokes.reduce((total, s) => total + strokeLength(s), 0);
  assert.ok(Math.abs(encodeInk(strokes).length - sum) < 20);
});

test('finds where the writing starts and ends', () => {
  assert.deepEqual(inkRange([stroke]), { top: 20, bottom: 400 });
  assert.deepEqual(inkRange([]), { top: 0, bottom: 0 });
});

const measure = (text) => text.length * 20;

test('a question is broken into lines, stays the same after saving and is added once', () => {
  const long = 'What would you like to remember about today when you read this again next year?';
  const asked = withQuestion([], long, measure);
  assert.equal(asked[0].lines.length, 2);
  assert.equal(asked[0].lines.join(' '), long);
  const page = [...asked, stroke];
  assert.deepEqual(decodeInk(encodeInk(page)), page);
  assert.equal(withQuestion(page, long, measure), page);
});

test('a new question goes under the writing, and Arabic runs from the right', () => {
  const [, question] = withQuestion([stroke], 'ماذا تعلّمت اليوم؟', measure);
  assert.ok(question.y - 48 > 400);
  assert.equal(question.rtl, true);
});

test('a question without an answer is not saved', () => {
  assert.equal(encodeInk(withQuestion([], 'Why?', measure)), '');
});

test('the eraser hits a line between its points, and a dot', () => {
  const line = { size: 4, points: [0, 0, 0.5, 100, 0, 0.5] };
  assert.ok(strokeTouches(line, 50, 10, 14));
  assert.ok(!strokeTouches(line, 50, 30, 14));
  assert.ok(!strokeTouches(line, 130, 0, 14));
  assert.ok(strokeTouches({ size: 4, points: [5, 5, 0.5] }, 8, 8, 14));
});

test('the server takes as much ink as the page holds', () => {
  const server = fs.readFileSync(path.resolve(import.meta.dirname, '../../server/controllers/journalController.js'), 'utf8');
  assert.equal(Number(server.match(/const MAX_INK = ([\d_]+)/)[1].replaceAll('_', '')), MAX_INK);
});
