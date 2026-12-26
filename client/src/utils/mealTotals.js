// The server works these out for signed-in users (healthController.js). A guest's
// meals never reach it, so the page adds them up the same way.
const round1 = (n) => Math.round(n * 10) / 10;
const sum = (list, key) => list.reduce((total, x) => total + (Number(x[key]) || 0), 0);

export const withMealTotals = (meal) => {
  const items = meal.items || [];
  return {
    ...meal,
    totalCalories: Math.round(sum(items, 'calories')),
    totalProtein: round1(sum(items, 'protein')),
    totalCarbs: round1(sum(items, 'carbs')),
    totalFat: round1(sum(items, 'fat')),
  };
};

// A guest's meals of one day, with their totals.
export const guestMealsOn = (meals, date) => meals.filter((m) => m.date === date).map(withMealTotals);

// Adds the totals of the day's meals to its summary (goal, water …).
export const withDayTotals = (summary, meals) => {
  const caloriesConsumed = sum(meals, 'totalCalories');
  return {
    ...summary,
    caloriesConsumed,
    remainingCalories: Math.max(0, (summary.dailyCalorieGoal || 2000) - caloriesConsumed),
    totalProtein: round1(sum(meals, 'totalProtein')),
    totalCarbs: round1(sum(meals, 'totalCarbs')),
    totalFat: round1(sum(meals, 'totalFat')),
  };
};
