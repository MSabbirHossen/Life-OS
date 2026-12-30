// A link to recipes for a food of the diet plan. It opens a web search, so no recipe is
// loaded or kept here and a link can never go dead.

const COOKED_ROLES = new Set(['grain', 'morningGrain', 'main', 'pulse', 'veg', 'morningProtein', 'protein']);
/** Bought ready to eat. */
const READY = new Set(['pita-bread-khubz', 'whole-grain-bread-slice', 'greek-yogurt-plain-non-fat', 'cottage-cheese-low-fat', 'milk-whole-cow']);

/** The dish without how it was weighed: "Rohu (Rui, Raw)" is "Rohu". */
export const dishName = (shown) => shown.replace(/\s*\([^)]*\)/g, '').replace(/\s+(نيء|نيئة)$/, '').replace(/[,،]/g, '').trim();

/** `shown` is the name in the reader's language, `search` a text such as "{x} recipe". Null when there is nothing to cook. */
export const recipeUrl = (line, shown, search) =>
  COOKED_ROLES.has(line.role) && !READY.has(line.id)
    ? `https://www.google.com/search?q=${encodeURIComponent(search.replace('{x}', dishName(shown)))}`
    : null;
