// What the diet planner chooses from. The numbers of each food are in config/foodDatabase.js;
// here is only where a food fits and how much of it makes a sensible portion.
// The reasons behind the styles, with sources, are in docs/diet-planner.md.

export const GOALS = ['lose_fat', 'maintain', 'build_muscle'];
export const PACES = ['gentle', 'steady', 'faster'];
export const WORK = { sitting: 1.3, mixed: 1.45, physical: 1.65 }; // times the resting need, without training
export const STYLES = ['balanced', 'mediterranean', 'dash', 'high_protein', 'lower_carb'];
export const CUISINES = ['bangladeshi', 'saudi', 'everyday', 'mixed'];
export const EATS = ['all', 'fish', 'vegetarian', 'vegan'];
export const LEAVE_OUT = ['milk', 'egg', 'fish', 'shellfish', 'nuts', 'wheat', 'soy', 'red meat'];
export const PATTERNS = ['regular', 'early', 'window'];

/** Share of the day's energy from fat and carbs that a style aims for, and grams of protein per kg. */
export const STYLE_RULES = {
  balanced: { fat: [0.2, 0.32], carbs: [0.45, 0.65] },
  mediterranean: { fat: [0.28, 0.4], carbs: [0.4, 0.55], whole: true },
  dash: { fat: [0.2, 0.3], carbs: [0.48, 0.62], whole: true },
  high_protein: { fat: [0.2, 0.33], carbs: [0.35, 0.55], protein: 1.8 },
  lower_carb: { fat: [0.33, 0.45], carbs: [0.25, 0.4], whole: true, protein: 1.6 },
};

/** What the 14 main meals of a week are built around. Red meat at most twice. */
export const MAINS = {
  balanced: ['fish', 'chicken', 'pulse', 'fish', 'chicken', 'egg', 'red', 'fish', 'chicken', 'pulse', 'fish', 'chicken', 'egg', 'chicken'],
  mediterranean: ['fish', 'pulse', 'chicken', 'fish', 'pulse', 'chicken', 'fish', 'egg', 'chicken', 'pulse', 'fish', 'chicken', 'pulse', 'fish'],
  dash: ['chicken', 'fish', 'pulse', 'chicken', 'fish', 'pulse', 'chicken', 'fish', 'pulse', 'chicken', 'fish', 'chicken', 'fish', 'pulse'],
  high_protein: ['chicken', 'fish', 'chicken', 'egg', 'fish', 'chicken', 'red', 'fish', 'chicken', 'fish', 'chicken', 'red', 'fish', 'chicken'],
  lower_carb: ['fish', 'chicken', 'egg', 'fish', 'chicken', 'red', 'fish', 'chicken', 'fish', 'egg', 'chicken', 'fish', 'red', 'chicken'],
};
/** Used as well when there is no meat or fish. */
export const PLANT_MAINS = ['pulse', 'soy', 'egg', 'dairy'];

/** The meals of a day: their share of the energy, how they are logged, and what is in them. */
export const DAY_PATTERNS = {
  regular: [
    { slot: 'breakfast', type: 'Breakfast', share: 0.25, roles: ['morningGrain', 'morningProtein', 'fruit'] },
    { slot: 'lunch', type: 'Lunch', share: 0.35, roles: ['grain', 'main', 'pulse', 'veg', 'salad', 'oil'] },
    { slot: 'snack', type: 'Snack', share: 0.12, roles: ['fruit', 'extra'] },
    { slot: 'dinner', type: 'Dinner', share: 0.28, roles: ['grain', 'main', 'veg', 'oil'] },
  ],
  early: [
    { slot: 'breakfast', type: 'Breakfast', share: 0.32, roles: ['morningGrain', 'morningProtein', 'dairy', 'fruit'] },
    { slot: 'lunch', type: 'Lunch', share: 0.37, roles: ['grain', 'main', 'pulse', 'veg', 'salad', 'oil'] },
    { slot: 'snack', type: 'Snack', share: 0.1, roles: ['fruit', 'extra'] },
    { slot: 'dinner', type: 'Dinner', share: 0.21, roles: ['grain', 'main', 'veg', 'oil'] },
  ],
  window: [
    { slot: 'lunch', type: 'Lunch', share: 0.42, roles: ['grain', 'main', 'pulse', 'veg', 'salad', 'fruit', 'oil'] },
    { slot: 'snack', type: 'Snack', share: 0.18, roles: ['fruit', 'dairy', 'extra'] },
    { slot: 'dinner', type: 'Dinner', share: 0.4, roles: ['grain', 'main', 'veg', 'oil'] },
  ],
  // Suhoor 30–40%, iftar 40–50%, the rest 10–20% (IDF-DAR).
  fasting: [
    { slot: 'suhoor', type: 'Breakfast', share: 0.35, roles: ['morningGrain', 'morningProtein', 'dairy', 'fruit'] },
    { slot: 'iftar', type: 'Dinner', share: 0.45, roles: ['dates', 'grain', 'main', 'pulse', 'veg', 'salad', 'oil'] },
    { slot: 'night', type: 'Snack', share: 0.2, roles: ['fruit', 'protein', 'extra'] },
  ],
};

const B = 'bangladeshi';
const S = 'saudi';
const E = 'everyday';
// [least, step, most] of a food, in its own unit.
const RICE = [50, 25, 350];
const VEG = [100, 25, 200];
const RAW_FISH = [80, 20, 240];
const CUT_FRUIT = [100, 50, 250];
const NUTS = [10, 5, 40];

const food = (id, portion, cuisines, more = {}) => ({ id, portion, cuisines, has: [], ...more });
const wheat = { has: ['wheat'] };
const wholeWheat = { has: ['wheat'], whole: true };
const fish = { has: ['fish'], animal: 'fish', kind: 'fish' };
const shellfish = { has: ['shellfish'], animal: 'fish', kind: 'fish' };
const chicken = { animal: 'meat', kind: 'chicken' };
const red = { has: ['red meat'], animal: 'meat', kind: 'red' };
const egg = { has: ['egg'], animal: 'egg', kind: 'egg' };
const milk = { has: ['milk'], animal: 'milk', kind: 'dairy' };
const pulse = { kind: 'pulse' };
const soy = { has: ['soy'], kind: 'soy' };
const nuts = { has: ['nuts'] };

export const POOLS = {
  grain: [
    food('boiled-red-rice-lal-bhat', RICE, [B], { whole: true }),
    food('boiled-rice-bhat', RICE, [B]),
    food('ruti-flatbread', [1, 1, 5], [B], wholeWheat),
    food('brown-rice-cooked', RICE, [S, E], { whole: true }),
    food('white-rice-cooked', RICE, [S, E]),
    food('pita-bread-khubz', [0.5, 0.5, 3], [S], wheat),
    food('whole-wheat-roti-chapati', [1, 1, 5], [S, E], wholeWheat),
    food('boiled-potato', [100, 50, 450], [E, S]),
    food('sweet-potato-baked', [100, 50, 400], [E], { whole: true }),
    food('quinoa-cooked', RICE, [E], { whole: true }),
    food('pasta-cooked', RICE, [E], wheat),
  ],
  morningGrain: [
    food('ruti-flatbread', [1, 1, 4], [B], wholeWheat),
    food('rolled-oats-raw', [30, 10, 110], [B, S, E], { whole: true }),
    food('soaked-flattened-rice-chira', [100, 50, 400], [B]),
    food('whole-grain-bread-slice', [1, 1, 4], [S, E], wholeWheat),
    food('pita-bread-khubz', [0.5, 0.5, 3], [S], wheat),
    food('sweet-potato-baked', [100, 50, 400], [E], { whole: true }),
  ],
  morningProtein: [
    food('boiled-egg', [1, 1, 3], [B, S, E], egg),
    food('greek-yogurt-plain-non-fat', [100, 50, 300], [S, E], { ...milk, lean: true }),
    food('boiled-lentils-thick-masoor', [75, 25, 250], [B], pulse),
    food('boiled-chickpeas-chola', [50, 25, 200], [B, S], pulse),
    food('cottage-cheese-low-fat', [75, 25, 225], [E], { ...milk, lean: true }),
    food('hummus', [40, 10, 100], [S], pulse),
    food('tofu-firm', [80, 20, 220], [E], soy),
  ],
  main: [
    food('rohu-rui-raw', RAW_FISH, [B], fish),
    food('tilapia-raw', RAW_FISH, [B, S, E], fish),
    food('catla-katla-raw', RAW_FISH, [B], fish),
    food('rui-fish-curry-macher-jhol', [150, 50, 350], [B], fish),
    food('pabda-raw', RAW_FISH, [B], fish),
    food('hilsa-ilish-raw', [80, 20, 180], [B], fish),
    food('tiger-prawn-bagda-raw', RAW_FISH, [B, S, E], shellfish),
    food('fried-fish-saudi-style', [80, 20, 220], [S], fish),
    food('salmon-fillet-grilled', [80, 20, 200], [S, E], fish),
    food('tuna-canned-in-water', [80, 20, 200], [S, E], fish),
    food('chicken-breast-cooked-skinless', [70, 10, 220], [B, S, E], { ...chicken, lean: true }),
    food('chicken-curry-murgir-jhol', [150, 50, 350], [B], chicken),
    food('chicken-thigh-cooked-skinless', [70, 10, 220], [S, E], chicken),
    food('goat-meat-raw', [80, 20, 200], [B, S], red),
    food('lean-beef-steak-cooked', [80, 20, 180], [B, S, E], red),
    food('boiled-egg', [2, 1, 4], [B, S, E], egg),
    food('egg-curry-dimer-jhol', [150, 50, 300], [B], egg),
    food('boiled-mung-dal-thick', [150, 25, 350], [B], pulse),
    food('boiled-lentils-thick-masoor', [150, 25, 350], [B, S, E], pulse),
    food('boiled-chickpeas-chola', [100, 25, 300], [B, S, E], pulse),
    food('tofu-firm', [100, 20, 300], [B, S, E], soy),
    food('paneer', [40, 10, 110], [B, S, E], milk),
  ],
  pulse: [
    food('thin-lentil-dal-patla-dal', [100, 50, 300], [B], pulse),
    food('boiled-lentils-thick-masoor', [75, 25, 200], [B, S, E], pulse),
    food('boiled-mung-dal-thick', [75, 25, 200], [B], pulse),
    food('boiled-chickpeas-chola', [50, 25, 150], [S, E], pulse),
    food('hummus', [30, 10, 80], [S], pulse),
  ],
  veg: [
    food('boiled-spinach-palong-shak', VEG, [B, S, E]),
    food('boiled-pointed-gourd-potol', VEG, [B]),
    food('boiled-cauliflower', VEG, [B, S, E]),
    food('bottle-gourd-lau-raw', VEG, [B]),
    food('boiled-red-amaranth-lal-shak', VEG, [B]),
    food('boiled-okra-dheros', VEG, [B, S]),
    food('boiled-pumpkin', VEG, [B, S, E]),
    food('boiled-yardlong-beans-borboti', VEG, [B]),
    food('boiled-eggplant', VEG, [B, S, E]),
    food('boiled-cabbage', VEG, [B, S, E]),
    food('boiled-green-papaya', VEG, [B]),
    food('water-spinach-kolmi-shak-raw', VEG, [B]),
    food('boiled-carrot', VEG, [S, E]),
  ],
  salad: [
    food('cucumber', [60, 20, 160], [B, S, E]),
    food('tomato', [60, 20, 160], [B, S, E]),
    food('carrot-raw', [60, 20, 160], [B, S, E]),
  ],
  fruit: [
    food('guava-peyara', [1, 1, 2], [B]),
    food('sagar-banana', [1, 1, 2], [B]),
    food('ripe-papaya', CUT_FRUIT, [B, E]),
    food('apple-with-skin', [1, 1, 2], [B, S, E]),
    food('sweet-orange-malta', [1, 1, 2], [B, S]),
    food('pineapple-anaros', CUT_FRUIT, [B, E]),
    food('banana', [1, 1, 2], [S, E]),
    food('orange', [1, 1, 2], [S, E]),
    food('watermelon-tormuj', [150, 50, 350], [B, S, E]),
    food('strawberries', CUT_FRUIT, [E]),
    food('pomegranate-bedana', CUT_FRUIT, [S]),
  ],
  dairy: [
    food('greek-yogurt-plain-non-fat', [100, 50, 250], [B, S, E], { ...milk, lean: true }),
    food('milk-whole-cow', [100, 50, 300], [B, S, E], milk),
    food('cottage-cheese-low-fat', [75, 25, 200], [E], { ...milk, lean: true }),
  ],
  // The second bite of a snack: nuts on most days, yogurt or milk on the others.
  extra: [
    food('almonds-raw', NUTS, [S, E, B], nuts),
    food('greek-yogurt-plain-non-fat', [100, 50, 250], [B, S, E], { ...milk, lean: true }),
    food('peanuts-china-badam', NUTS, [B], nuts),
    food('walnuts', NUTS, [S, E], nuts),
    food('milk-whole-cow', [100, 50, 300], [B], milk),
    food('pistachios', NUTS, [S], nuts),
    food('puffed-rice-muri', [15, 5, 50], [B, S, E], { fallback: true }),
  ],
  dates: [food('fresh-dates-khejur', [2, 1, 4], [B, S, E])],
  oil: [
    food('soybean-oil', [4, 1, 20], [B, E], { has: ['soy'] }),
    food('olive-oil', [0.5, 0.5, 1.5], [S, E]),
    food('mustard-oil', [4, 1, 20], [B], { fallback: true }),
  ],
};
// The late snack of a fasting day has room for more protein.
POOLS.protein = POOLS.dairy.concat(POOLS.morningProtein.filter((f) => f.kind !== 'dairy'));
