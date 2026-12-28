// Verifies the food photo scanner against a stand-in for the Anthropic API and an in-memory database.
// Standalone script: node server/testFoodScan.js (no API key needed, nothing is billed).
import http from 'node:http';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

let reply = {};
let calls = [];
const fakeApi = http.createServer(async (req, res) => {
  let body = '';
  for await (const chunk of req) body += chunk;
  calls.push({ headers: req.headers, body: JSON.parse(body) });
  res.writeHead(reply.status || 200, { 'content-type': 'application/json' });
  res.end(JSON.stringify(reply.json));
});
await new Promise((r) => fakeApi.listen(0, '127.0.0.1', r));

process.env.VERCEL = '1'; // server.js must not start its own listener
process.env.JWT_SECRET = 'food-scan-test';
process.env.ANTHROPIC_API_KEY = 'test-key';
process.env.ANTHROPIC_BASE_URL = `http://127.0.0.1:${fakeApi.address().port}`;

const mongod = await MongoMemoryServer.create();
await mongoose.connect(mongod.getUri());
const { default: app } = await import('./server.js');
const { User } = await import('./models/User.js');
const { Meal } = await import('./models/Meal.js');
const { FoodItem } = await import('./models/FoodItem.js');
const { foodByName } = await import('./utils/foodLibrary.js');
const server = app.listen(0, '127.0.0.1');
await new Promise((r) => server.once('listening', r));

const user = await User.create({ name: 'Scan Tester', email: 'scan@example.com' });
const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET);
const post = async (path, body, auth = `Bearer ${token}`) => {
  const res = await fetch(`http://127.0.0.1:${server.address().port}/api${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(auth && { Authorization: auth }) },
    body: JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
};
const answer = (foods, stop_reason = 'end_turn') => ({
  json: {
    id: 'msg_1', type: 'message', role: 'assistant', model: 'claude-haiku-5-5', stop_reason, stop_sequence: null,
    usage: { input_tokens: 1, output_tokens: 1 },
    content: [{ type: 'thinking', thinking: '', signature: 'x' }, { type: 'text', text: typeof foods === 'string' ? foods : JSON.stringify({ foods }) }],
  },
});
const failure = (status, type, message = 'secret detail') => ({ status, json: { type: 'error', error: { type, message } } });

const image = 'data:image/jpeg;base64,/9j/4AAQ';
const rice = { name: 'Rice', amount: 180.4, unit: 'gram', caloriesPer100: 130, proteinPer100: 2.7, carbsPer100: 28, fatPer100: 0.3, confidence: 'high' };

const checks = {
  'needs sign-in': async () => {
    assert.equal((await post('/meals/scan', { image }, '')).status, 401);
    assert.equal(calls.length, 0);
  },
  'rejects anything but a photo': async () => {
    for (const bad of [undefined, 'hello', 'data:image/svg+xml;base64,AAAA', 'https://example.com/a.jpg', { a: 1 }]) {
      assert.equal((await post('/meals/scan', { image: bad })).status, 400);
    }
    assert.equal(calls.length, 0);
  },
  'returns the foods and logs nothing': async () => {
    reply = answer([rice]);
    const res = await post('/meals/scan', { image, language: 'bn' });
    assert.equal(res.status, 200);
    assert.deepEqual(res.body.foods, [{ ...rice, amount: 180 }]);
    assert.deepEqual(calls[0].body.messages[0].content[0].source, { type: 'base64', media_type: 'image/jpeg', data: '/9j/4AAQ' });
    assert.equal(calls[0].body.model, 'claude-haiku-5-5');
    assert.equal('fallbacks' in calls[0].body, false); // this model does not take them
    const [shared, own] = calls[0].body.system;
    assert.match(shared.text, /Kacchi Biryani: 350/);
    assert.deepEqual(shared.cache_control, { type: 'ephemeral' });
    assert.doesNotMatch(shared.text, /Bangla\b/); // the cached part is the same in every language
    assert.match(own.text, /Bangla/);
    assert.equal(await Meal.countDocuments(), 0);
  },
  'takes the numbers of a known food from the database and keeps the amount': async () => {
    reply = answer([
      { ...rice, name: 'কাচ্চি', listName: 'Kacchi Biryani', amount: 420 },
      { ...rice, name: 'Zebra stew', listName: 'Zebra Stew' },
      { ...rice, listName: '' },
    ]);
    const { foods } = (await post('/meals/scan', { image })).body;
    const kacchi = foodByName('Kacchi Biryani');
    assert.deepEqual(
      [foods[0].name, foods[0].amount, foods[0].caloriesPer100, foods[0].fatPer100, foods[0].table],
      ['Kacchi Biryani', 420, kacchi.caloriesPer100g, kacchi.fatPer100g, 'calculated']
    );
    assert.deepEqual(foods.slice(1).map((f) => [f.name, f.caloriesPer100, f.table]), [['Zebra stew', 130, undefined], ['Rice', 130, undefined]]);
  },
  'drops unusable foods and impossible values': async () => {
    reply = answer([{ ...rice, name: ' ' }, { ...rice, amount: 0 }, { ...rice, caloriesPer100: 5000, fatPer100: -3, confidence: 'sure' }]);
    const { body } = await post('/meals/scan', { image });
    assert.equal(body.foods.length, 1);
    assert.deepEqual([body.foods[0].caloriesPer100, body.foods[0].fatPer100, body.foods[0].confidence], [900, 0, 'low']);
  },
  'returns an empty list when there is no food': async () => {
    reply = answer([]);
    assert.deepEqual((await post('/meals/scan', { image })).body, { foods: [] });
  },
  'turns unusable answers into a clear error': async () => {
    for (const bad of [answer([rice], 'refusal'), answer([rice], 'schema_enforcement_failed'), answer('{"foods": ['), failure(400, 'invalid_request_error', 'messages.0.content.0.image.source.base64.data: Could not process image')]) {
      reply = bad;
      const res = await post('/meals/scan', { image });
      assert.deepEqual([res.status, res.body.code], [422, 'unreadable']);
    }
  },
  'does not blame the photo for an account problem': async () => {
    for (const message of ['Your credit balance is too low to access the Anthropic API. Please go to Plans & Billing to upgrade or purchase credits.', 'secret detail']) {
      reply = failure(400, 'invalid_request_error', message);
      const res = await post('/meals/scan', { image });
      assert.deepEqual([res.status, res.body.code], [503, 'unavailable']);
      assert.doesNotMatch(res.body.message, /credit|secret/);
    }
  },
  'hides API failures and never answers 401 for them': async () => {
    for (const [status, type, code] of [[401, 'authentication_error', 'unavailable'], [403, 'permission_error', 'unavailable'], [429, 'rate_limit_error', 'busy']]) {
      reply = failure(status, type);
      const res = await post('/meals/scan', { image });
      assert.deepEqual([res.status, res.body.code], [503, code]);
      assert.doesNotMatch(res.body.message, /secret/);
    }
  },
  'a confirmed scan is logged as shown and leaves the food library alone': async () => {
    await FoodItem.create({ userId: user._id, name: 'Rice', unitType: 'gram', caloriesPerUnit: 111 });
    const item = { name: 'Rice', quantity: 180, unit: 'gram', calories: 234, protein: 4.9, carbs: 50.4, fat: 0.5 };
    const res = await post('/meals', { date: '2026-12-26', mealType: 'Lunch', items: [item] });
    assert.equal(res.status, 201);
    assert.deepEqual([res.body.totalCalories, res.body.totalProtein, res.body.items[0].quantity], [234, 4.9, 180]);
    const library = await FoodItem.find();
    assert.deepEqual(library.map((f) => f.caloriesPerUnit), [111]);
  },
  'stops at the daily limit, also for scans at the same time': async () => {
    await User.updateOne({ _id: user._id }, { $set: { 'foodScans.count': 28 } });
    reply = answer([rice]);
    calls = [];
    const statuses = (await Promise.all(Array.from({ length: 5 }, () => post('/meals/scan', { image })))).map((r) => r.status);
    assert.deepEqual(statuses.sort(), [200, 200, 429, 429, 429]);
    assert.equal(calls.length, 2);
    await User.updateOne({ _id: user._id }, { $set: { 'foodScans.day': '2020-01-01' } });
    assert.equal((await post('/meals/scan', { image })).status, 200);
  },
};

let failures = 0;
for (const [name, check] of Object.entries(checks)) {
  try {
    await check();
    console.log(`✓ ${name}`);
  } catch (error) {
    failures += 1;
    console.log(`✗ ${name}\n${error.message}`);
  }
}
server.close();
fakeApi.close();
await mongoose.disconnect();
await mongod.stop();
console.log(failures ? `\n${failures} food scan checks failed` : '\nALL FOOD SCAN CHECKS PASSED');
process.exit(failures ? 1 : 0);
