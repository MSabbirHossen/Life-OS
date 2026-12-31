import { CalendarEvent } from '../models/CalendarEvent.js';
import { Journal } from '../models/Journal.js';
import { entriesFrom, pickQuestion } from './questionRules.js';

/** The question for this person on a day, by their calendar and journal. */
export const questionForUser = async (userId, date) => {
  const [events, entries] = await Promise.all([
    CalendarEvent.find({ userId, $or: [{ repeat: 'none', endDate: { $gte: date } }, { repeat: { $in: ['monthly', 'yearly'] } }] })
      .select('title allDay startDate endDate endTime repeat repeatUntil skipDates doneDates')
      .sort({ startDate: 1, startTime: 1 })
      .lean(),
    Journal.find({ userId, date: { $gte: entriesFrom(date), $lte: date } })
      .select('date moods promptQuestion promptAnswer notesForTomorrow hasInk')
      .lean(),
  ]);
  return pickQuestion({ date, events, entries });
};
