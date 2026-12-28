import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { DHIKR, SETS } from '../src/config/adhkar.js';
import { addCount, isDone, isSetDone, nextOpen, openAt, openNext, readCounts, restart, setForHour, writeCounts } from '../src/utils/adhkarCount.js';
import { loadWaiting, monthRange, queueDay, sendDays, totalOf } from '../src/utils/dhikrLog.js';

const at = (time) => new Date(`2026-12-28T${time}:00`);
const say = (state, set, times) => {
  let now = state;
  for (let i = 0; i < times; i += 1) now = addCount(now, set, 1);
  return now;
};

const verses = path.resolve(import.meta.dirname, '../public/verses');
const read = (source) =>
  fs.readdirSync(path.join(verses, source)).flatMap((f) => JSON.parse(fs.readFileSync(path.join(verses, source, f), 'utf8')));
// Letters only: the books spell the marks and some letters in slightly different ways.
const letters = (text) =>
  text
    .replace(/[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/[^\u0621-\u064a]+/g, ' ')
    .trim();

test('the next dhikr opens when a round is complete', () => {
  const { state } = readCounts(null, at('08:00'));
  let now = openAt(state, 'prayer', 4);
  assert.equal(SETS.prayer[4][0], 'subhan');
  now = say(now, 'prayer', 32);
  assert.equal(openNext(now, 'prayer').at.prayer, 4);
  now = openNext(say(now, 'prayer', 1), 'prayer');
  assert.equal(SETS.prayer[now.at.prayer][0], 'hamd');
  assert.equal(now.counts.prayer[4], 33);
  assert.equal(now.counts.prayer[5], 0);
});

test('adding ten stops at the number and does not spill into the next dhikr', () => {
  let { state } = readCounts(null, at('08:00'));
  state = openAt(state, 'prayer', 4);
  for (let i = 0; i < 4; i += 1) state = addCount(state, 'prayer', 10);
  assert.equal(state.counts.prayer[4], 33);
  assert.equal(addCount(readCounts(null).state, 'prayer', -1).counts.prayer[0], 0);
});

test('a whole set can be finished, and skipped ones come back', () => {
  for (const set of ['morning', 'evening', 'prayer', 'sleep']) {
    let state = openAt(readCounts(null, at('08:00')).state, set, 2);
    for (let i = 0; i < SETS[set].length; i += 1) {
      assert.equal(isSetDone(set, state.counts), false);
      state = openNext(say(state, set, SETS[set][state.at[set]][1]), set);
    }
    assert.equal(isSetDone(set, state.counts), true, set);
    assert.equal(isSetDone(set, restart(state, set).counts), false);
  }
});

test('a dhikr with no set number keeps counting and never opens the next one', () => {
  const index = SETS.any.findIndex(([, times]) => times === 0);
  const state = say(openAt(readCounts(null).state, 'any', index), 'any', 150);
  assert.equal(state.counts.any[index], 150);
  assert.equal(isDone('any', index, state.counts), false);
  assert.equal(openNext(state, 'any').at.any, index);
  assert.ok(SETS.any[nextOpen('any', index, state.counts)][1] > 0);
});

test('counts last for the day, then start fresh', () => {
  const { state } = readCounts(null, at('08:00'));
  const saved = writeCounts(say(state, 'prayer', 2), 'prayer', at('08:00'));
  assert.equal(readCounts(saved, at('08:10')).state.counts.prayer[0], 2);
  assert.equal(readCounts(saved, at('08:10')).set, 'prayer');
  assert.equal(readCounts(saved, at('18:00')).set, 'evening');
  assert.equal(readCounts(saved, new Date('2026-12-29T08:00:00')).state.counts.prayer[0], 0);
  for (const bad of ['', '{', '{}', 'null', '{"date":"2026-12-28","counts":{},"at":{}}']) {
    assert.equal(readCounts(bad, at('08:00')).state.counts.morning[0], 0);
  }
  assert.deepEqual([2, 8, 13, 17, 22].map(setForHour), ['sleep', 'morning', 'prayer', 'evening', 'sleep']);
});

test('every dhikr has its texts, and only in the right letters', () => {
  assert.deepEqual([...new Set(Object.values(SETS).flat().map(([id]) => id))].sort(), Object.keys(DHIKR).sort());
  for (const [id, d] of Object.entries(DHIKR)) {
    assert.ok(d.en && d.bn && d.name.en && d.name.bn && d.name.ar && d.ar.length, id);
    assert.ok(!/[A-Za-z0-9]/.test(d.bn + d.name.bn + d.name.ar + d.ar.join('')), id);
  }
});

test('the Quran texts are the ones in the app', () => {
  const quran = new Set(read('quran').map((v) => v.ar));
  for (const id of ['kursi', 'quls', 'baqarah']) {
    for (const verse of DHIKR[id].ar.flatMap((part) => part.split(' ۝ '))) assert.ok(quran.has(verse), `${id}: ${verse}`);
  }
});

test('the Bukhari and Muslim texts match the hadith they name', () => {
  const books = { bukhari: read('bukhari'), muslim: read('muslim') };
  // Named in the hadith without the full words, or read from the Quran.
  const described = ['istighfar', 'subhan', 'hamd', 'akbar', 'tawbah', 'salawat', 'kursi', 'quls', 'baqarah'];
  // The hadith gives the evening words in full and the start of the morning ones.
  const opening = { asbahna: 'أصبحنا وأصبح الملك لله' };
  for (const [id, , book, number] of Object.values(SETS).flat()) {
    if (!books[book]) continue;
    const found = books[book].filter((h) => h.n.match(/^\d+/)[0] === String(number));
    assert.ok(found.length, `${book} ${number}`);
    if (described.includes(id)) continue;
    const text = letters(opening[id] || DHIKR[id].ar[0]);
    // Muslim 2723 has the narrator's own note ("I think he said") between the two halves.
    assert.ok(found.some((h) => letters(h.ar).replace('قال اراه قال فيهن ', '').includes(text)), `${id} ${book} ${number}`);
  }
});

test('the day log keeps every time said, also after starting a set again', () => {
  let state = openAt(readCounts(null, at('08:00')).state, 'prayer', 4);
  state = say(state, 'prayer', 40); // stops at 33
  state = say(openAt(restart(state, 'prayer'), 'prayer', 4), 'prayer', 10);
  state = addCount(state, 'prayer', -1);
  assert.equal(state.said.prayer.subhan, 42);
  const back = readCounts(writeCounts(state, 'prayer', at('08:00')), at('09:00')).state;
  assert.deepEqual([back.said, back.device], [state.said, state.device]);
  assert.equal(totalOf({ prayer: { subhan: 42, hamd: 3 }, any: { hawl: 5 } }), 50);
});

test('a day waits on the device until the server has it', async () => {
  const map = new Map();
  const storage = { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, v) };
  const day = { date: '2026-12-28', device: 'aaaaaaaaaaaaaaaa', said: { any: { hawl: 1 } } };
  queueDay(storage, 'me', day);
  await assert.rejects(sendDays(storage, 'me', { post: async () => Promise.reject(new Error('offline')) }));
  assert.equal(Object.keys(loadWaiting(storage, 'me')).length, 1);

  const sent = [];
  const api = {
    post: async (_, body) => {
      sent.push(body.said.any.hawl);
      if (sent.length === 1) queueDay(storage, 'me', { ...day, said: { any: { hawl: 2 } } });
    },
  };
  await sendDays(storage, 'me', api);
  assert.equal(Object.keys(loadWaiting(storage, 'me')).length, 1); // counted while it was sending
  await sendDays(storage, 'me', api);
  assert.deepEqual([sent, loadWaiting(storage, 'me'), loadWaiting(storage, 'other')], [[1, 2], {}, {}]);
});

test('months go back over a new year', () => {
  assert.deepEqual(monthRange(new Date(2027, 0, 31), 0), { from: '2027-01-01', to: '2027-01-31' });
  assert.deepEqual(monthRange(new Date(2027, 2, 31), 1), { from: '2027-02-01', to: '2027-02-28' });
  assert.deepEqual(monthRange(new Date(2027, 0, 31), 1), { from: '2026-12-01', to: '2026-12-31' });
});
