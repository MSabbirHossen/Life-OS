import mongoose from 'mongoose';
import { EVENT_COLORS, EVENT_REPEATS } from '../utils/calendarEvents.js';

// Dates and times are the user's own clock ("2026-12-24", "09:30"), like every
// other tracker in the app. endDate is the last day, included.
const calendarEventSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    allDay: { type: Boolean, default: false },
    startDate: { type: String, required: true },
    startTime: { type: String, default: '' },
    endDate: { type: String, required: true },
    endTime: { type: String, default: '' },
    repeat: { type: String, enum: EVENT_REPEATS, default: 'none' },
    // Weekly events only: 0 = Sunday … 6 = Saturday.
    repeatDays: { type: [Number], default: [] },
    // Last day the event may start on; empty means it never ends.
    repeatUntil: { type: String, default: '' },
    // Start dates taken out of a repeating event (deleted or changed on their own).
    skipDates: { type: [String], default: [] },
    // Minutes before the start; null means no reminder.
    reminderMinutes: { type: Number, default: null },
    color: { type: String, enum: EVENT_COLORS, default: 'indigo' },
    location: { type: String, trim: true, maxlength: 200, default: '' },
    notes: { type: String, trim: true, maxlength: 5000, default: '' },
  },
  { timestamps: true }
);

calendarEventSchema.index({ userId: 1, startDate: 1 });

export const CalendarEvent = mongoose.model('CalendarEvent', calendarEventSchema);
