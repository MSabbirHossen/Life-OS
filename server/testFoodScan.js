// Verifies the food photo scanner against a stand-in for the Gemini API and an in-memory database.
// Standalone script: node server/testFoodScan.js (no API key needed, nothing is billed).
import http from 'node:http';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

let replies = []; // the last one repeats
let calls = [];
const fakeApi = http.createServer(async (req, res) => {
  let body = '';
  for await (const chunk of req) body += chunk;
  calls.push({ url: req.url, headers: req.headers, body: JSON.parse(body) });
  const reply = replies.length > 1 ? replies.shift() : replies[0];
  res.writeHead(reply.status || 200, { 'content-type': 'application/json' });
  res.end(JSON.stringify(reply.json));
});
await new Promise((r) => fakeApi.listen(0, '127.0.0.1', r));

process.env.VERCEL = '1'; // server.js must not start its own listener
process.env.JWT_SECRET = 'food-scan-test';
process.env.GEMINI_API_KEY = 'test-key';
process.env.GEMINI_BASE_URL = `http://127.0.0.1:${fakeApi.address().port}`;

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
const answer = (foods, status = 'completed') => ({
  json: {
    id: 'int_1', status,
    steps: [
      { type: 'thought', status: 'done', signature: 'x' },
      { type: 'model_output', status: 'done', content: [{ type: 'text', text: typeof foods === 'string' ? foods : JSON.stringify({ foods }) }] },
    ],
  },
});
const failure = (status, code, message = 'secret detail') => ({ status, json: { error: { code, message } } });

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
    replies = [answer([rice])];
    const res = await post('/meals/scan', { image, language: 'bn' });
    assert.equal(res.status, 200);
    assert.deepEqual(res.body.foods, [{ ...rice, amount: 180 }]);
    const [{ url, headers, body }] = calls;
    assert.equal(url, '/v1beta/interactions');
    assert.equal(headers['x-goog-api-key'], 'test-key');
    assert.equal(body.model, 'gemini-helium');
    assert.equal(body.store, false); // Google is asked not to store the request
    assert.deepEqual(body.input[0], { type: 'image', mime_type: 'image/jpeg', data: '/9j/4AAQ' });
    assert.match(body.system_instruction, /Kacchi Biryani: 350/);
    assert.match(body.system_instruction, /Write each name in Bangla/);
    assert.equal(await Meal.countDocuments(), 0);
  },
  'takes the numbers of a known food from the database and keeps the amount': async () => {
    replies = [answer([
      { ...rice, name: 'কাচ্চি', listName: 'Kacchi Biryani', amount: 420 },
      { ...rice, name: 'Zebra stew', listName: 'Zebra Stew' },
      { ...rice, listName: '' },
    ])];
    const { foods } = (await post('/meals/scan', { image })).body;
    const kacchi = foodByName('Kacchi Biryani');
    assert.deepEqual(
      [foods[0].name, foods[0].amount, foods[0].caloriesPer100, foods[0].fatPer100, foods[0].table],
      ['Kacchi Biryani', 420, kacchi.caloriesPer100g, kacchi.fatPer100g, 'calculated']
    );
    assert.deepEqual(foods.slice(1).map((f) => [f.name, f.caloriesPer100, f.table]), [['Zebra stew', 130, undefined], ['Rice', 130, undefined]]);
  },
  'drops unusable foods and impossible values': async () => {
    replies = [answer([{ ...rice, name: ' ' }, { ...rice, amount: 0 }, { ...rice, caloriesPer100: 5000, fatPer100: -3, confidence: 'sure' }])];
    const { body } = await post('/meals/scan', { image });
    assert.equal(body.foods.length, 1);
    assert.deepEqual([body.foods[0].caloriesPer100, body.foods[0].fatPer100, body.foods[0].confidence], [900, 0, 'low']);
  },
  'returns an empty list when there is no food': async () => {
    replies = [answer([])];
    assert.deepEqual((await post('/meals/scan', { image })).body, { foods: [] });
  },
  'turns unusable answers into a clear error': async () => {
    const badImage = failure(400, 'invalid_request', 'Unable to process input image');
    for (const bad of [answer([rice], 'incomplete'), answer([rice], 'failed'), answer('{"foods": ['), badImage, failure(400, 'safety')]) {
      replies = [bad];
      const res = await post('/meals/scan', { image });
      assert.deepEqual([res.status, res.body.code], [422, 'unreadable']);
    }
  },
  'hides API failures and never answers 401 or blames the photo for them': async () => {
    for (const [status, error, answered, code] of [
      [400, 'failed_precondition', 503, 'unavailable'], [401, 'authentication', 503, 'unavailable'], [402, 'payment_required', 503, 'unavailable'],
      [403, 'permission_denied', 503, 'unavailable'], [404, 'model_not_found', 503, 'unavailable'],
      [429, 'rate_limit_exceeded', 503, 'busy'], [429, 'quota_exceeded', 429, 'limit'],
    ]) {
      replies = [failure(status, error)];
      const res = await post('/meals/scan', { image });
      assert.deepEqual([res.status, res.body.code], [answered, code]);
      assert.doesNotMatch(res.body.message, /secret/);
    }
  },
  'logs the reason when Google wraps the error in a list': async () => {
    const logged = [];
    const { error } = console;
    console.error = (...parts) => logged.push(parts.join(' '));
    replies = [{ status: 403, json: [{ error: { code: 403, message: 'Permission denied on the service.', status: 'PERMISSION_DENIED' } }] }];
    const res = await post('/meals/scan', { image });
    console.error = error;
    assert.deepEqual([res.status, res.body.code], [503, 'unavailable']);
    assert.match(logged.join(), /Permission denied on the service/);
  },
  'tries once more when Gemini is overloaded': async () => {
    calls = [];
    replies = [failure(503, 'service_unavailable'), answer([rice])];
    assert.equal((await post('/meals/scan', { image })).status, 200);
    assert.equal(calls.length, 2);
    calls = [];
    replies = [failure(503, 'service_unavailable')];
    assert.equal((await post('/meals/scan', { image })).body.code, 'unavailable');
    assert.equal(calls.length, 2);
  },
  'is off without a key': async () => {
    calls = [];
    delete process.env.GEMINI_API_KEY;
    const res = await post('/meals/scan', { image });
    process.env.GEMINI_API_KEY = 'test-key';
    assert.deepEqual([res.status, res.body.code, calls.length], [503, 'unavailable', 0]);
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
    replies = [answer([rice])];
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
