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
    // Start dates the user marked as done; those days are no longer shown.
    doneDates: { type: [String], default: undefined },
    // Minutes before the start; null means no reminder.
    reminderMinutes: { type: Number, default: null },
    color: { type: String, enum: EVENT_COLORS, default: 'indigo' },
    location: { type: String, trim: true, maxlength: 200, default: '' },
    notes: { type: String, trim: true, maxlength: 5000, default: '' },
    // Only for events imported from Google Calendar: where one came from, the
    // import that saw it last, and what it held then (eventFingerprint).
    google: {
      type: new mongoose.Schema({ calendar: String, id: String, run: String, fingerprint: String }, { _id: false }),
      default: undefined,
    },
  },
  { timestamps: true }
);

calendarEventSchema.index({ userId: 1, startDate: 1 });
calendarEventSchema.index(
  { userId: 1, 'google.calendar': 1, 'google.id': 1 },
  { unique: true, partialFilterExpression: { 'google.id': { $type: 'string' } } }
);

export const CalendarEvent = mongoose.model('CalendarEvent', calendarEventSchema);
