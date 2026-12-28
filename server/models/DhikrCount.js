import mongoose from 'mongoose';

// What one device counted on one day: { morning: { kursi: 1 }, prayer: { subhan: 99 } }.
// A device always sends its whole total for the day, so a repeated or late send
// never counts twice, and the day's log is the sum of the devices.
const dhikrCountSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    date: { type: String, required: true },
    device: { type: String, required: true },
    said: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true, minimize: false }
);

dhikrCountSchema.index({ userId: 1, date: -1, device: 1 }, { unique: true });

export const DhikrCount = mongoose.model('DhikrCount', dhikrCountSchema);
