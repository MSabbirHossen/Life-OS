import mongoose from 'mongoose';

// What the user wants and has. The newest active one is the plan in use.
const workoutPlanSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    active: { type: Boolean, default: true },
    startDate: { type: String, required: true }, // YYYY-MM-DD format
    // As checked by readProfile in utils/workoutProfile.js.
    profile: { type: mongoose.Schema.Types.Mixed, required: true },
  },
  { timestamps: true }
);
workoutPlanSchema.index({ userId: 1, active: 1, createdAt: -1 });

// One week as utils/workoutPlanner.js made it, with what the user did.
const workoutPlanWeekSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    planId: { type: mongoose.Schema.Types.ObjectId, ref: 'WorkoutPlan', required: true },
    number: { type: Number, required: true },
    startDate: { type: String, required: true }, // YYYY-MM-DD format
    endDate: { type: String, required: true },
    easyWeek: { type: Boolean, default: false },
    days: { type: mongoose.Schema.Types.Mixed, default: [] },
    muscles: { type: mongoose.Schema.Types.Mixed, default: [] },
    cardio: { type: mongoose.Schema.Types.Mixed, default: {} },
    tips: { type: [String], default: [] },
    // What this week was built from: the next week is worked out from it.
    state: { type: mongoose.Schema.Types.Mixed, required: true },
    // Why this week looks as it does: the look back on the week before.
    review: { type: mongoose.Schema.Types.Mixed, default: null },
  },
  { timestamps: true, minimize: false }
);
// Two devices asking for the next week at once get one.
workoutPlanWeekSchema.index({ planId: 1, number: 1 }, { unique: true });

export const WorkoutPlan = mongoose.model('WorkoutPlan', workoutPlanSchema);
export const WorkoutPlanWeek = mongoose.model('WorkoutPlanWeek', workoutPlanWeekSchema);
