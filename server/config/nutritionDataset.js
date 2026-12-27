// Offered as buttons before the user has favourites of their own (ids in foodDatabase.js).
export const QUICK_FOODS = [
  'chicken-breast-cooked-skinless', 'boiled-egg', 'brown-rice-cooked', 'banana', 'oatmeal-cooked-with-water', 'avocado',
];

/**
 * Standardized calorie and macro calculation for any food portion size.
 * Handles grams/ml (per 100g baseline) and piece/serving (per piece baseline).
 */
export const calculateFoodNutrients = ({
  foodItem,
  name,
  quantity = 1,
  unit = 'gram',
  caloriesPerUnit,
  proteinPerUnit,
  carbsPerUnit,
  fatPerUnit,
  caloriesPer100g,
  proteinPer100g,
  carbsPer100g,
  fatPer100g,
  caloriesPerPiece,
  proteinPerPiece,
  carbsPerPiece,
  fatPerPiece,
  customCalories,
  customProtein,
  customCarbs,
  customFat,
}) => {
  const qty = Math.max(0, Number(quantity) || 0);

  // If user entered custom total calories directly
  if (customCalories !== undefined && Number(customCalories) > 0) {
    return {
      calories: Math.round(Number(customCalories) * 10) / 10,
      protein: Math.round((Number(customProtein) || 0) * 10) / 10,
      carbs: Math.round((Number(customCarbs) || 0) * 10) / 10,
      fat: Math.round((Number(customFat) || 0) * 10) / 10,
    };
  }

  const isGramOrMl = unit === 'gram' || unit === 'g' || unit === 'ml';

  if (isGramOrMl) {
    const calPer100 =
      caloriesPer100g !== undefined
        ? Number(caloriesPer100g)
        : foodItem?.caloriesPer100g !== undefined
        ? Number(foodItem.caloriesPer100g)
        : caloriesPerUnit !== undefined
        ? Number(caloriesPerUnit)
        : foodItem?.caloriesPerUnit !== undefined
        ? Number(foodItem.caloriesPerUnit)
        : 100;

    const pPer100 =
      proteinPer100g !== undefined
        ? Number(proteinPer100g)
        : foodItem?.proteinPer100g !== undefined
        ? Number(foodItem.proteinPer100g)
        : proteinPerUnit !== undefined
        ? Number(proteinPerUnit)
        : foodItem?.proteinPerUnit !== undefined
        ? Number(foodItem.proteinPerUnit)
        : 0;

    const cPer100 =
      carbsPer100g !== undefined
        ? Number(carbsPer100g)
        : foodItem?.carbsPer100g !== undefined
        ? Number(foodItem.carbsPer100g)
        : carbsPerUnit !== undefined
        ? Number(carbsPerUnit)
        : foodItem?.carbsPerUnit !== undefined
        ? Number(foodItem.carbsPerUnit)
        : 0;

    const fPer100 =
      fatPer100g !== undefined
        ? Number(fatPer100g)
        : foodItem?.fatPer100g !== undefined
        ? Number(foodItem.fatPer100g)
        : fatPerUnit !== undefined
        ? Number(fatPerUnit)
        : foodItem?.fatPerUnit !== undefined
        ? Number(foodItem.fatPerUnit)
        : 0;

    return {
      calories: Math.round((calPer100 / 100) * qty * 10) / 10,
      protein: Math.round((pPer100 / 100) * qty * 10) / 10,
      carbs: Math.round((cPer100 / 100) * qty * 10) / 10,
      fat: Math.round((fPer100 / 100) * qty * 10) / 10,
    };
  }

  // Piece or serving based
  const calPerPiece =
    caloriesPerPiece !== undefined
      ? Number(caloriesPerPiece)
      : foodItem?.caloriesPerPiece !== undefined
      ? Number(foodItem.caloriesPerPiece)
      : caloriesPerUnit !== undefined
      ? Number(caloriesPerUnit)
      : foodItem?.caloriesPerUnit !== undefined
      ? Number(foodItem.caloriesPerUnit)
      : 100;

  const pPerPiece =
    proteinPerPiece !== undefined
      ? Number(proteinPerPiece)
      : foodItem?.proteinPerPiece !== undefined
      ? Number(foodItem.proteinPerPiece)
      : proteinPerUnit !== undefined
      ? Number(proteinPerUnit)
      : foodItem?.proteinPerUnit !== undefined
      ? Number(foodItem.proteinPerUnit)
      : 5;

  const cPerPiece =
    carbsPerPiece !== undefined
      ? Number(carbsPerPiece)
      : foodItem?.carbsPerPiece !== undefined
      ? Number(foodItem.carbsPerPiece)
      : carbsPerUnit !== undefined
      ? Number(carbsPerUnit)
      : foodItem?.carbsPerUnit !== undefined
      ? Number(foodItem.carbsPerUnit)
      : 10;

  const fPerPiece =
    fatPerPiece !== undefined
      ? Number(fatPerPiece)
      : foodItem?.fatPerPiece !== undefined
      ? Number(foodItem.fatPerPiece)
      : fatPerUnit !== undefined
      ? Number(fatPerUnit)
      : foodItem?.fatPerUnit !== undefined
      ? Number(foodItem.fatPerUnit)
      : 2;

  return {
    calories: Math.round(calPerPiece * qty * 10) / 10,
    protein: Math.round(pPerPiece * qty * 10) / 10,
    carbs: Math.round(cPerPiece * qty * 10) / 10,
    fat: Math.round(fPerPiece * qty * 10) / 10,
  };
};
