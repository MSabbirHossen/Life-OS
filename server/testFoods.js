// Verifies the food database, its public API and the food search. Standalone script: node server/testFoods.js
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

process.env.VERCEL = '1'; // server.js must not start its own listener
process.env.JWT_SECRET = 'foods-test';

const { FOOD_LIBRARY, searchLibrary } = await import('./utils/foodLibrary.js');
const { FOOD_PHOTOS } = await import('./config/foodPhotos.js');
const { QUICK_FOODS } = await import('../client/src/config/quickFoods.js');
const { default: app } = await import('./server.js');
const { User } = await import('./models/User.js');
const { FoodItem } = await import('./models/FoodItem.js');

// No product search on the internet while testing.
const realFetch = globalThis.fetch;
let online = 0;
globalThis.fetch = (url, options) => {
  if (!String(url).includes('openfoodfacts')) return realFetch(url, options);
  online += 1;
  return Promise.resolve(Response.json({ products: [{ product_name: 'Test Bar', nutriments: { 'energy-kcal_100g': 400 } }] }));
};

const server = app.listen(0, '127.0.0.1');
await new Promise((r) => server.once('listening', r));
const get = async (url, headers) => {
  const res = await fetch(`http://127.0.0.1:${server.address().port}/api${url}`, { headers });
  return { status: res.status, body: await res.json() };
};
const first = (q) => searchLibrary(q).foods[0]?.name;

let mongod;
const checks = {
  'every food has an id, three names, a serving, a source and all its values': () => {
    assert.ok(FOOD_LIBRARY.length >= 440);
    for (const key of ['id', 'name', 'bn', 'ar']) assert.equal(new Set(FOOD_LIBRARY.map((f) => f[key])).size, FOOD_LIBRARY.length, key);
    for (const f of FOOD_LIBRARY) {
      for (const m of ['calories', 'protein', 'carbs', 'fat']) {
        for (const per of ['Per100g', 'PerPiece', 'PerUnit']) assert.ok(Number.isFinite(f[m + per]) && f[m + per] >= 0, `${f.name} ${m}${per}`);
      }
      assert.ok(f.servingG > 0, `${f.name} has no serving`);
      assert.ok(['sfda', 'fctb', 'usda', 'dhaka', 'calculated'].includes(f.source) && f.ref, `${f.name} has no source`);
      assert.ok(f.caloriesPer100g <= 900, f.name);
      assert.ok(f.proteinPer100g + f.carbsPer100g + f.fatPer100g <= 101, f.name);
    }
  },
  'the calories agree with the protein, carbs and fat': () => {
    const off = FOOD_LIBRARY.filter((f) => {
      const worked = f.proteinPer100g * 4 + f.carbsPer100g * 4 + f.fatPer100g * 9;
      return Math.abs(worked - f.caloriesPer100g) > Math.max(18, f.caloriesPer100g * 0.13);
    });
    assert.deepEqual(off.map((f) => f.name), []);
  },
  'the quick foods on the page have the same numbers': () => {
    for (const quick of QUICK_FOODS) {
      const food = FOOD_LIBRARY.find((f) => f.name === quick.name);
      for (const m of ['calories', 'protein', 'carbs', 'fat']) assert.equal(quick[`${m}PerUnit`], food[`${m}PerUnit`], `${quick.name} ${m}`);
    }
  },
  'every food has a photo, and every photo has a credit': () => {
    const ids = new Set(FOOD_LIBRARY.map((f) => f.id));
    const folder = path.resolve(import.meta.dirname, '../client/public/foods');
    for (const f of FOOD_LIBRARY) assert.ok(FOOD_PHOTOS[f.id], `${f.name} has no photo`);
    for (const [id, photo] of Object.entries(FOOD_PHOTOS)) {
      assert.ok(ids.has(id), id);
      assert.ok(fs.existsSync(path.join(folder, `${id}.webp`)), id);
      assert.ok(photo.licence && photo.page.startsWith('https://commons.wikimedia.org/'), id);
    }
  },
  'finds foods in three languages and in other spellings': () => {
    assert.equal(first('biriyani'), 'Kacchi Biryani');
    assert.equal(first('কাচ্চি'), 'Kacchi Biryani');
    assert.match(first('كبسه'), /Kabsa/);
    assert.equal(first('phuchka'), 'Fuchka');
    assert.match(first('hilsha'), /Hilsa/);
    assert.ok(searchLibrary('eggs').foods.length);
    assert.ok(searchLibrary('coke').foods.every((f) => /cola/i.test(f.name) && !/chocolate/i.test(f.name)));
    assert.equal(searchLibrary('zzzz').total, 0);
  },
  'the public API needs neither an account nor the database': async () => {
    const { status, body } = await get('/foods?cuisine=saudi&limit=3');
    assert.deepEqual([status, body.foods.length, body.foods.every((f) => f.cuisine === 'saudi')], [200, 3, true]);
    assert.ok(body.total > 100);
    const next = await get('/foods?cuisine=saudi&limit=3&offset=3');
    assert.notEqual(next.body.foods[0].id, body.foods[0].id);
    assert.equal((await get('/foods/kacchi-biryani')).body.name, 'Kacchi Biryani');
    assert.equal((await get('/foods/nothing')).status, 404);
    assert.equal((await get('/foods?cuisine=x')).status, 400);
    assert.equal((await get('/foods?q[a]=1&limit=-4')).status, 200);
  },
  'the search in the app has servings, sources and the user\'s own numbers first': async () => {
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());
    const user = await User.create({ name: 'Food Tester', email: 'foods@example.com' });
    const headers = { Authorization: `Bearer ${jwt.sign({ id: user._id }, process.env.JWT_SECRET)}` };
    const search = async (q) => (await get(`/food-items/search?q=${encodeURIComponent(q)}`, headers)).body;

    const [kacchi] = await search('কাচ্চি');
    assert.deepEqual([kacchi.name, kacchi.servingG, kacchi.table], ['Kacchi Biryani', 350, 'calculated']);
    assert.equal(kacchi.caloriesPerPiece, Math.round(kacchi.caloriesPer100g * 3.5)); // one serving

    await FoodItem.create({ userId: user._id, name: 'Kacchi Biryani', unitType: 'gram', caloriesPerUnit: 222 });
    await FoodItem.create({ userId: user._id, name: 'Mystery Roll', unitType: 'piece', caloriesPerUnit: 90 });
    const own = (await search('কাচ্চি')).filter((f) => f.name === 'Kacchi Biryani');
    assert.deepEqual(own.map((f) => [f.source, f.caloriesPer100g, f.table]), [['user', 222, undefined]]);
    const roll = (await search('mystery'))[0];
    assert.deepEqual([roll.caloriesPerPiece, roll.caloriesPer100g], [90, undefined]); // unknown, not made up

    const starters = (await get('/food-items/frequent', headers)).body;
    assert.ok(starters.some((f) => f.name === 'Banana' && f.caloriesPerUnit === 122 && f.table === 'usda'));

    online = 0;
    await search('burger');
    assert.equal(online, 0); // enough foods of our own
    assert.ok((await search('zzbar')).some((f) => f.name === 'Test Bar'));
    assert.ok(Array.isArray(await search('(')));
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
await mongoose.disconnect();
await mongod?.stop();
console.log(failures ? `\n${failures} food checks failed` : '\nALL FOOD CHECKS PASSED');
process.exit(failures ? 1 : 0);
