import mongoose from 'mongoose';

// What the user wants, eats and leaves out. The newest active one is the plan in use.
const dietPlanSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    active: { type: Boolean, default: true },
    startDate: { type: String, required: true }, // YYYY-MM-DD format
    // As checked by readProfile in utils/dietProfile.js.
    profile: { type: mongoose.Schema.Types.Mixed, required: true },
    // The user's own calorie goal, put back when the plan ends.
    goalBefore: { type: Number },
  },
  { timestamps: true }
);
dietPlanSchema.index({ userId: 1, active: 1, createdAt: -1 });

// One week as utils/dietPlanner.js made it. What was eaten is in the meal log.
const dietPlanWeekSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    planId: { type: mongoose.Schema.Types.ObjectId, ref: 'DietPlan', required: true },
    number: { type: Number, required: true },
    startDate: { type: String, required: true }, // YYYY-MM-DD format
    endDate: { type: String, required: true },
    energy: { type: mongoose.Schema.Types.Mixed, required: true },
    protein: { type: Number, required: true },
    water: { type: Number, default: 8 },
    days: { type: mongoose.Schema.Types.Mixed, default: [] },
    tips: { type: [String], default: [] },
    // What this week was built from: the next week is worked out from it.
    state: { type: mongoose.Schema.Types.Mixed, required: true },
    // Why this week looks as it does: the look back on the week before.
    review: { type: mongoose.Schema.Types.Mixed, default: null },
  },
  { timestamps: true, minimize: false }
);
// Two devices asking for the next week at once get one.
dietPlanWeekSchema.index({ planId: 1, number: 1 }, { unique: true });

export const DietPlan = mongoose.model('DietPlan', dietPlanSchema);
export const DietPlanWeek = mongoose.model('DietPlanWeek', dietPlanWeekSchema);
