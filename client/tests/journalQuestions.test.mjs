import test from 'node:test';
import assert from 'node:assert/strict';
import { JOURNAL_QUESTIONS, JOURNAL_STEPS, RETIRED_QUESTIONS } from '../src/config/journalQuestions.js';
import { nameOf } from '../src/i18n/names.js';
import { AREAS, answersByArea, areaOf, lastPlan, otherQuestion, stepOf } from '../src/utils/journalQuestions.js';

test('every question, area and plan is in Bangla and Arabic, also the ones no longer asked', () => {
  const texts = [...JOURNAL_QUESTIONS.map((q) => q.question), ...AREAS, ...Object.values(JOURNAL_STEPS), ...Object.keys(RETIRED_QUESTIONS)];
  assert.deepEqual(texts.filter((text) => ['bn', 'ar'].some((lang) => nameOf(lang, text) === text)), []);
});

test('a question knows its area and the plan it ends with', () => {
  for (const { question, area } of JOURNAL_QUESTIONS) {
    assert.equal(areaOf(question), area);
    assert.equal(stepOf(question), JOURNAL_STEPS[area]);
  }
  assert.equal(areaOf('How was your salah today?'), 'deen');
  assert.equal(stepOf('Something else'), undefined);
});

test('another question is never the same one and stays in the chosen area', () => {
  const [{ question }] = JOURNAL_QUESTIONS;
  for (let i = 0; i < 200; i += 1) {
    assert.notEqual(otherQuestion(question), question);
    const next = otherQuestion(question, 'deen');
    assert.ok(next !== question && areaOf(next) === 'deen');
  }
});

test('answers are counted by area over 30 days, blank ones left out', () => {
  const entry = (date, promptQuestion, promptAnswer) => ({ date, promptQuestion, promptAnswer });
  const counts = answersByArea(
    [
      entry('2026-12-30', 'Who did you help today?', 'A neighbour'),
      entry('2026-12-01', 'How was your salah today?', 'Good'),
      entry('2026-11-30', 'How was your salah today?', 'Too long ago'),
      entry('2026-12-31', 'Who did you help today?', 'Not yet'),
      entry('2026-12-29', 'What made you laugh today?', ' '),
    ],
    '2026-12-30'
  );
  assert.deepEqual(Object.entries(counts).filter(([, n]) => n), [['deen', 1], ['service', 1]]);
});

test('the last plan is the newest from the week before, not the one of the day itself', () => {
  const entries = [
    { date: '2027-01-02', notesForTomorrow: 'Today' },
    { date: '2026-12-30', notesForTomorrow: 'Older' },
    { date: '2026-12-31', notesForTomorrow: 'Read after Fajr' },
    { date: '2027-01-01', notesForTomorrow: ' ' },
  ];
  assert.equal(lastPlan(entries, '2027-01-02').notesForTomorrow, 'Read after Fajr');
  assert.equal(lastPlan(entries, '2027-01-20'), null);
});
