import test from 'node:test';
import assert from 'node:assert/strict';
import { dishName, recipeUrl } from '../src/utils/recipeLink.js';
import { FOOD_NAMES } from '../src/i18n/foodNames.js';
import { translations } from '../src/i18n/index.js';
import { POOLS } from '../../server/config/dietPlanData.js';
import { FOOD_DATABASE } from '../../server/config/foodDatabase.js';

const query = (url) => new URL(url).searchParams.get('q');

test('a dish is searched without how it was weighed', () => {
  assert.equal(dishName('Rohu (Rui, Raw)'), 'Rohu');
  assert.equal(dishName('Boiled Lentils, Thick (Masoor)'), 'Boiled Lentils Thick');
  assert.equal(dishName('রুই মাছ (কাঁচা)'), 'রুই মাছ');
  assert.equal(dishName('سمك الروهو نيء'), 'سمك الروهو');
});

test('every main dish has a recipe link in all three languages', () => {
  for (const { id } of [...POOLS.main, ...POOLS.veg, ...POOLS.pulse]) {
    const { name } = FOOD_DATABASE.find((f) => f.id === id);
    const [bn, ar] = FOOD_NAMES[name];
    for (const [language, shown] of Object.entries({ en: name, bn, ar })) {
      const url = recipeUrl({ id, role: 'main' }, shown, translations[language].diet.day.recipeSearch);
      const q = query(url);
      assert.ok(url.startsWith('https://www.google.com/search?q='));
      assert.ok(q.includes(dishName(shown)) && !/[{}()]/.test(q), q);
    }
  }
});

test('food that is not cooked has no link', () => {
  for (const line of [{ id: 'cucumber', role: 'salad' }, { id: 'banana', role: 'fruit' }, { id: 'olive-oil', role: 'oil' }, { id: 'milk-whole-cow', role: 'protein' }, { id: 'pita-bread-khubz', role: 'grain' }]) {
    assert.equal(recipeUrl(line, 'x', '{x} recipe'), null);
  }
});
