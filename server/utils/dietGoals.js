import { DietPlan, DietPlanWeek } from '../models/DietPlan.js';

const FIELDS = ['protein', 'carbs', 'fat'];

/**
 * Grams of protein, carbs and fat the diet plan has for a day: { protein, carbs, fat }.
 * Null without a plan, before it began, and when the user has chosen another calorie goal since.
 */
export const plannedMacros = async (userId, calorieGoal, date) => {
  const plan = await DietPlan.findOne({ userId, active: true }).sort({ createdAt: -1 }).select('startDate').lean();
  if (!plan || date < plan.startDate) return null;
  const mine = { userId, planId: plan._id };
  const [last, asked] = await Promise.all([
    DietPlanWeek.findOne(mine).sort({ number: -1 }).select('energy days').lean(),
    DietPlanWeek.findOne({ ...mine, startDate: { $lte: date }, endDate: { $gte: date } }).sort({ number: -1 }).select('days').lean(),
  ]);
  if (!last || last.energy.kcal !== calorieGoal) return null;
  const day = asked?.days.find((d) => d.date === date);
  // Until the next week is planned, an average day of the last one counts.
  const days = day ? [day] : last.days;
  return Object.fromEntries(FIELDS.map((f) => [f, Math.round(days.reduce((sum, d) => sum + d[f], 0) / days.length)]));
};
