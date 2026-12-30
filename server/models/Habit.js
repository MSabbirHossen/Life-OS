import mongoose from 'mongoose';

const habitSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Habit name is required'],
      trim: true,
    },
    category: {
      type: String,
      enum: [
        'Health',
        'Learning',
        'Productivity',
        'Project / Work',
        'Work',
        'Project',
        'Projects',
        'Work & Projects',
        'Deen',
        'Family & Home',
        'Mindset',
        'Mindfulness',
        'Other',
        'General',
      ],
      default: 'Productivity',
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    targetFrequency: {
      type: String,
      enum: ['daily', 'weekly', 'custom', 'Daily', 'Weekly', 'Custom'],
      default: 'daily',
      set: (v) => (typeof v === 'string' ? v.toLowerCase() : v),
    },
    customDays: {
      type: [String],
      default: [],
    },
    targetValue: {
      type: Number,
      default: 1, // 1 for boolean check-off, or N for numeric target (e.g. 30 mins)
    },
    unit: {
      type: String,
      trim: true,
      default: '', // e.g. 'mins', 'pages', 'glasses'
    },
    // The tracker that ticks it, e.g. 'quran' or 'salah:Fajr'; '' for none.
    // The list is in utils/autoHabits.js.
    autoFrom: {
      type: String,
      default: '',
    },
    // Workout, study and sleep only: the least minutes that count.
    autoMinutes: {
      type: Number,
      default: 0,
    },
    archived: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

habitSchema.index({ userId: 1, archived: 1 });

export const Habit = mongoose.model('Habit', habitSchema);
