// Verifies which journal question comes when. Standalone script, in-memory database:
//   node server/testQuestionRules.js
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

process.env.VERCEL = '1'; // server.js must not start its own listener
process.env.JWT_SECRET = 'question-rules-test';

const { kindOf, pickQuestion, specialDay } = await import('./utils/questionRules.js');
const { AREA_IDS, questionById } = await import('./utils/journalLibrary.js');

const shift = (date, days) => new Date(Date.parse(date) + days * 86400000).toISOString().slice(0, 10);
const text = (id) => questionById(id).en;
const entry = (date, fields = {}) => ({ date, moods: [], promptQuestion: '', promptAnswer: '', notesForTomorrow: '', ...fields });
const event = (title, startDate, fields = {}) => ({ title, startDate, endDate: startDate, allDay: true, repeat: 'none', ...fields });
const DAY = '2027-01-13'; // A Wednesday without anything special.
const FRIDAY = '2027-01-15';
const pick = (fields) => pickQuestion({ date: DAY, ...fields });

const checks = {
  'an ordinary day takes its turn, and the same input gives the same question': () => {
    assert.equal(pick().reason.rule, 'turn');
    assert.deepEqual(pick(), pick());
    assert.equal(pick({ date: FRIDAY }).every, 'week');
  },
  'a day that is answered keeps its question': () => {
    const entries = [entry(DAY, { promptQuestion: text('health-3'), promptAnswer: 'Badly' })];
    const kept = pick({ entries, events: [event('Exam', shift(DAY, 1))] });
    assert.deepEqual([kept.id, kept.reason.rule], ['health-3', 'kept']);
    entries[0].promptAnswer = ' ';
    assert.equal(pick({ entries, events: [event('Exam', shift(DAY, 1))] }).id, 'on-examBefore');
  },
  'events are known by their title, in three languages': () => {
    const kinds = {
      exam: ['Physics exam', 'Final Exams', 'পদার্থবিজ্ঞান পরীক্ষার দিন', 'الامتحان النهائي', 'Quizzes'],
      doctor: ['Blood test', 'Dentist', 'ডাক্তার দেখানো', 'موعد الطبيب'],
      interview: ['Job interview', 'মৌখিক ভাইভা', 'مقابلة عمل'],
      deadline: ['Assignment due', 'অ্যাসাইনমেন্ট জমা', 'آخر موعد للتقديم'],
      trip: ['Flight to Sylhet', 'সিলেট ভ্রমণ', 'السفر إلى مكة'],
      family: ["Rafi's birthday", 'বিয়ে'.normalize('NFD'), 'বোনের বিয়ে', 'حفل زفاف'],
      meeting: ['Team meeting', 'মিটিং', 'اجتماع الفريق'],
      undefined: ['Latest news', 'Example', 'Buy milk', 'জমাদিউল আউয়াল', 'Residue', ''],
    };
    for (const [kind, titles] of Object.entries(kinds)) for (const title of titles) assert.equal(String(kindOf(title)), kind, title);
  },
  'an event asks the day before and on the day it ends': () => {
    const at = (events) => pick({ events });
    assert.deepEqual(at([event('Physics exam', shift(DAY, 1))]).reason, { rule: 'eventBefore', title: 'Physics exam' });
    assert.equal(at([event('Physics exam', DAY)]).id, 'on-examAfter');
    const trip = event('Trip', shift(DAY, -3), { endDate: DAY });
    assert.equal(at([trip]).id, 'on-tripAfter');
    assert.equal(at([{ ...trip, endDate: shift(DAY, 1) }]).reason.rule, 'turn');
    assert.equal(at([{ ...trip, endDate: shift(DAY, 1), allDay: false, startTime: '09:00', endTime: '00:00' }]).id, 'on-tripAfter');
    // Tomorrow before today, and a doctor before a meeting.
    assert.equal(at([event('Exam', DAY), event('Meeting', shift(DAY, 1)), event('Doctor', shift(DAY, 1))]).id, 'on-doctorBefore');
  },
  'repeating events: birthdays count, weekly ones, done and skipped ones do not': () => {
    const birthday = event('Birthday', '2020-01-14', { repeat: 'yearly' });
    assert.equal(pick({ events: [birthday] }).id, 'on-familyBefore');
    for (const fields of [{ repeat: 'weekly' }, { repeat: 'daily' }, { skipDates: ['2027-01-14'] }, { doneDates: ['2027-01-14'] }, { repeatUntil: '2026-06-01' }])
      assert.equal(pick({ events: [{ ...birthday, ...fields }] }).reason.rule, 'turn', JSON.stringify(fields));
  },
  'special days': () => {
    const year = Array.from({ length: 365 }, (_, i) => shift('2027-01-01', i)).map((date) => [specialDay(date), date]).filter(([key]) => key);
    const of = (key) => year.filter(([k]) => k === key).map(([, date]) => date);
    assert.equal(of('monthEnd').length, 11);
    assert.deepEqual([of('yearStart'), of('yearEnd')], [['2027-01-01'], ['2027-12-31']]);
    assert.equal(of('eid').length, 2);
    // Umm al-Qura: 1 Ramadan 1448 is 8 February 2027, Eid 9 or 10 March.
    assert.deepEqual(of('ramadanStart'), ['2027-02-09']);
    for (const key of ['ramadanSoon', 'ramadanLastTen', 'ramadanEnd', 'dhulHijjah', 'arafah', 'hijriYear', 'ashura']) assert.equal(of(key).length, 1, key);
    for (const [key, date] of year) assert.equal(pickQuestion({ date }).id, `on-${key}`);
  },
  'a mood brings a fitting question, then a rest': () => {
    const tired = entry(shift(DAY, -1), { moods: ['Happy', 'Tired'] });
    assert.deepEqual([pick({ entries: [tired] }).id, pick({ entries: [tired] }).reason], ['health-3', { rule: 'mood', mood: 'Tired' }]);
    assert.notEqual(pick({ entries: [{ ...tired, promptQuestion: text('health-3') }] }).reason.rule, 'mood');
    // Another mood the next day rests too.
    assert.notEqual(pick({ entries: [{ ...tired, moods: ['Happy'], promptQuestion: text('health-3') }] }).reason.rule, 'mood');
    assert.equal(pick({ entries: [tired, entry(shift(DAY, -5), { promptQuestion: text('health-3') })] }).id, 'mindset-3');
    assert.equal(pick({ entries: [{ ...tired, date: shift(DAY, -4) }] }).reason.rule, 'turn');
  },
  'hard days bring a kind question, also on Friday, and none about faults': () => {
    const low = (n, fields) => entry(shift(FRIDAY, -n), { moods: ['Frustrated'], ...fields });
    assert.equal(pick({ date: FRIDAY, entries: [low(1), low(2)] }).id, 'on-hardDays');
    assert.equal(pick({ date: FRIDAY, entries: [low(1)] }).reason.rule, 'week');
    const faults = ['character-4', 'character-6', 'character-week-2', 'deen-6', 'mindset-5'];
    for (let i = 0; i < 200; i += 1) {
      const date = shift(DAY, i);
      const entries = [entry(shift(date, -1), { moods: ['Tired'], promptQuestion: text('health-3') })];
      assert.ok(!faults.includes(pickQuestion({ date, entries }).id), date);
    }
  },
  'a plan is checked, once a week at most': () => {
    const planned = entry(shift(DAY, -1), { notesForTomorrow: 'Read after Fajr' });
    assert.deepEqual([pick({ entries: [planned] }).id, pick({ entries: [planned] }).reason.rule], ['on-planCheck', 'plan']);
    assert.notEqual(pick({ entries: [planned, entry(shift(DAY, -6), { promptQuestion: text('on-planCheck') })] }).reason.rule, 'plan');
  },
  'areas written about least come first': () => {
    const written = AREA_IDS.filter((id) => !['money', 'health', 'service'].includes(id));
    const entries = written.map((id, i) => entry(shift(DAY, -5 - i), { promptQuestion: text(`${id}-1`), promptAnswer: 'Yes' }));
    const areas = new Set();
    for (let i = 0; i < 3; i += 1) {
      const { area, reason } = pickQuestion({ date: shift('2027-01-16', i), entries });
      assert.deepEqual(reason, { rule: 'area', area });
      areas.add(area);
    }
    assert.deepEqual([...areas].sort(), ['health', 'money', 'service']);
    assert.equal(pick({ entries: entries.slice(0, 4) }).reason.rule, 'turn');
  },
  'someone who writes every day for a year hears no question twice within its days': () => {
    const moods = [['Happy'], ['Tired'], ['Calm'], [], ['Productive'], ['Frustrated'], ['Reflective']];
    const entries = [];
    const last = {};
    const rules = {};
    for (let i = 0; i < 365; i += 1) {
      const date = shift('2027-01-01', i);
      const { id, every, en, reason } = pickQuestion({ date, entries });
      rules[reason.rule] = (rules[reason.rule] || 0) + 1;
      const gap = last[id] ? (Date.parse(date) - Date.parse(last[id])) / 86400000 : Infinity;
      const least = reason.rule === 'mood' || reason.rule === 'hardDays' ? 14 : every === 'week' ? 60 : id === 'on-planCheck' ? 7 : every === 'day' ? 30 : 1;
      assert.ok(gap > least, `${id} again after ${gap} days (${reason.rule})`);
      last[id] = date;
      entries.push(entry(date, { moods: moods[(i * 3) % 7], promptQuestion: en, promptAnswer: 'x', notesForTomorrow: i % 4 ? '' : 'plan' }));
    }
    assert.ok(rules.mood < 365 / 3 && Object.keys(last).length > 90, JSON.stringify(rules));
    console.log('  a year of days by rule:', JSON.stringify(rules));
  },
};

const mongod = await MongoMemoryServer.create();
let server;
try {
  for (const [name, check] of Object.entries(checks)) {
    check();
    console.log(`✓ ${name}`);
  }

  await mongoose.connect(mongod.getUri());
  const { default: app } = await import('./server.js');
  const { User } = await import('./models/User.js');
  const { CalendarEvent } = await import('./models/CalendarEvent.js');
  const { Journal } = await import('./models/Journal.js');
  server = app.listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  const accountFor = async (email) => {
    const user = await User.create({ name: 'Tester', email });
    const headers = { Authorization: `Bearer ${jwt.sign({ id: user._id }, process.env.JWT_SECRET)}` };
    return { id: user._id, get: async (url) => (await fetch(`http://127.0.0.1:${server.address().port}/api${url}`, { headers })).json() };
  };
  const [a, b] = [await accountFor('a@example.com'), await accountFor('b@example.com')];
  await CalendarEvent.create({ userId: a.id, title: 'Secret exam', allDay: true, startDate: shift(DAY, 1), endDate: shift(DAY, 1) });
  await Journal.create({ userId: b.id, date: shift(DAY, -1), moods: ['Tired'] });

  assert.equal((await a.get(`/journal/question?date=${DAY}`)).id, 'on-examBefore');
  assert.equal((await b.get(`/journal/question?date=${DAY}`)).id, 'health-3');
  assert.equal((await a.get('/journal/question?date=2027-02-30')).message, 'date must be YYYY-MM-DD');
  console.log('✓ each person gets the question of their own calendar and journal');
  const { prompt } = (await a.get(`/dashboard/summary?date=${DAY}`)).summary;
  assert.deepEqual([prompt.question, prompt.reason.title], [text('on-examBefore'), 'Secret exam']);
  console.log('✓ the dashboard shows the same one');
  assert.equal((await fetch(`http://127.0.0.1:${server.address().port}/api/journal/question?date=${DAY}`)).status, 401);
  console.log('✓ not without an account');
  console.log('All question rule checks passed');
} catch (error) {
  console.error('✗', error);
  process.exitCode = 1;
} finally {
  server?.close();
  await mongoose.disconnect();
  await mongod.stop();
  process.exit();
}
