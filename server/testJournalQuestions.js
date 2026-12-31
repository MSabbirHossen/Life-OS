// Verifies the journal questions and their public API. Standalone script: node server/testJournalQuestions.js
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import path from 'node:path';

process.env.VERCEL = '1'; // server.js must not start its own listener
process.env.JWT_SECRET = 'journal-questions-test';

const { AREA_IDS, asPrompt, isWeekDay, questionsInTurn } = await import('./utils/journalLibrary.js');
const { JOURNAL_QUESTIONS } = await import('./config/journalQuestions.js');
const { default: app } = await import('./server.js');

const server = app.listen(0, '127.0.0.1');
await new Promise((r) => server.once('listening', r));
const call = async (url) => {
  const res = await fetch(`http://127.0.0.1:${server.address().port}/api/journal-questions${url}`);
  return { status: res.status, body: await res.json() };
};
const days = (from, count) => Array.from({ length: count }, (_, i) => new Date(Date.parse(from) + i * 86400000).toISOString().slice(0, 10));
const questionOfDay = (date) => questionsInTurn(date, isWeekDay(date) ? 'week' : 'day')[0];
const isFriday = (date) => new Date(date).getUTCDay() === 5;

const checks = {
  'the generated files match scripts/journal/questions.mjs': () => {
    execFileSync(process.execPath, [path.resolve(import.meta.dirname, '../scripts/journal/build.mjs'), '--check']);
  },
  'Fridays ask about the week, other days about the day': () => {
    for (const date of days('2026-12-01', 400)) assert.equal(questionOfDay(date).every, isFriday(date) ? 'week' : 'day', date);
  },
  'every question comes up before any comes back, and areas take turns': () => {
    const all = days('2026-12-01', 400);
    for (const [every, some] of [['day', all.filter((d) => !isFriday(d))], ['week', all.filter(isFriday)]]) {
      const total = JOURNAL_QUESTIONS.filter((q) => q.every === every).length;
      const asked = some.map(questionOfDay);
      assert.equal(new Set(asked.slice(0, total).map((q) => q.id)).size, total);
      asked.slice(0, -AREA_IDS.length).forEach((_, i) => assert.equal(new Set(asked.slice(i, i + AREA_IDS.length).map((q) => q.area)).size, AREA_IDS.length));
    }
  },
  'the list works without an account or a database, with filters, search and pages': async () => {
    const { status, body } = await call('?area=deen&every=week');
    assert.equal(status, 200);
    assert.equal(body.total, 2);
    assert.equal(body.areas.length, 12);
    assert.ok(body.questions.every((q) => q.en && q.bn && q.ar && q.step.en && q.step.bn && q.step.ar));
    assert.ok((await call(`?q=${encodeURIComponent('সালাত')}`)).body.total > 0);
    const second = await call('?limit=5&offset=5');
    assert.equal(second.body.questions.length, 5);
    assert.equal(second.body.questions[0].id, JOURNAL_QUESTIONS[5].id);
  },
  'today, random and one by id': async () => {
    assert.equal((await call('/today?date=2027-01-08')).body.every, 'week');
    assert.equal((await call('/today?date=2026-12-31')).body.id, 'on-yearEnd');
    // Questions for special days come only on their day.
    for (let i = 0; i < 100; i += 1) assert.notEqual((await call('/random?area=deen')).body.every, 'occasion');
    for (let i = 0; i < 30; i += 1) {
      const { body } = await call('/random?area=study&every=week&not=study-week-1');
      assert.equal(body.id, 'study-week-2');
    }
    assert.equal((await call('/health-3')).body.area, 'health');
  },
  'wrong requests are refused': async () => {
    for (const url of ['?area=nothing', '?every=year', '/random?area=x', '/today', '/today?date=2026-13-45']) assert.equal((await call(url)).status, 400, url);
    assert.equal((await call('/nothing')).status, 404);
  },
  'installed apps still get the shape they know': () => {
    const prompt = asPrompt(questionOfDay('2026-12-30'));
    assert.ok(typeof prompt.question === 'string' && AREA_IDS.includes(prompt.category));
  },
};

try {
  for (const [name, check] of Object.entries(checks)) {
    await check();
    console.log(`✓ ${name}`);
  }
  console.log('All journal question checks passed');
} catch (error) {
  console.error('✗', error);
  process.exitCode = 1;
} finally {
  server.close();
  process.exit();
}
