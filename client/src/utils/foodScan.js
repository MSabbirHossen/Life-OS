// Food scanner helpers: shrinking the photo, and the numbers for a changed amount.

const MAX_SIDE = 1280;

const round1 = (n) => Math.round(n * 10) / 10;

// A smaller JPEG keeps the upload under the server's 1 MB limit and the scan quick.
export const shrinkPhoto = async (file) => {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff'; // JPEG has no transparency
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    let photo = canvas.toDataURL('image/jpeg', 0.8);
    if (photo.length > 900_000) photo = canvas.toDataURL('image/jpeg', 0.5);
    return photo;
  } finally {
    URL.revokeObjectURL(url);
  }
};

export const portionOf = (food) => {
  const factor = (Number(food.amount) || 0) / 100;
  return {
    calories: Math.round(food.caloriesPer100 * factor),
    protein: round1(food.proteinPer100 * factor),
    carbs: round1(food.carbsPer100 * factor),
    fat: round1(food.fatPer100 * factor),
  };
};

export const totalOf = (foods) =>
  foods.map(portionOf).reduce(
    (sum, p) => ({
      calories: sum.calories + p.calories,
      protein: round1(sum.protein + p.protein),
      carbs: round1(sum.carbs + p.carbs),
      fat: round1(sum.fat + p.fat),
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0 }
  );

export const isReady = (food) => Boolean(food.name.trim()) && Number(food.amount) >= 0.1;

// One log entry per food, as the edit form handles a single food per entry. The values per
// 100 g are left out, so an estimate never replaces a food saved in the user's own library.
export const toMeal = (food, date, mealType) => ({
  date,
  mealType,
  items: [{ name: food.name.trim(), quantity: Number(food.amount), unit: food.unit, ...portionOf(food) }],
});

/** The scanned food after the user picked the right one: that food's numbers, the same amount. */
export const replaceFood = (food, picked) => ({
  ...food,
  name: picked.name,
  caloriesPer100: picked.caloriesPer100g,
  proteinPer100: picked.proteinPer100g,
  carbsPer100: picked.carbsPer100g,
  fatPer100: picked.fatPer100g,
  table: picked.table || 'own',
  photo: picked.photo,
  confidence: 'high',
});

/** The scan is in grams, so only foods with values per 100 g can replace a scanned one. */
export const canReplace = (picked) =>
  ['calories', 'protein', 'carbs', 'fat'].every((macro) => Number.isFinite(picked[`${macro}Per100g`]));
