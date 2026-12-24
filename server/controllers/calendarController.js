import mongoose from 'mongoose';
import { CalendarEvent } from '../models/CalendarEvent.js';
import { isDate, readEvent } from '../utils/calendarEvents.js';

const fail = (res, error, fallback) => {
  console.error('[Calendar]:', error);
  res.status(500).json({ message: fallback });
};

const findOwn = (req) =>
  mongoose.isValidObjectId(req.params.id)
    ? CalendarEvent.findOne({ _id: req.params.id, userId: req.user._id })
    : null;

// Everything that can fall between two days. Repeating events are sent once;
// the app works out the days they fall on.
export const getEvents = async (req, res) => {
  try {
    const { from, to } = req.query;
    if (!isDate(from) || !isDate(to) || from > to) {
      return res.status(400).json({ message: 'Choose a valid date range' });
    }
    const events = await CalendarEvent.find({
      userId: req.user._id,
      startDate: { $lte: to },
      $or: [{ repeat: { $ne: 'none' } }, { endDate: { $gte: from } }],
    })
      .sort({ startDate: 1, startTime: 1 })
      .lean();
    res.json(events);
  } catch (error) {
    fail(res, error, 'Could not load your calendar');
  }
};

export const createEvent = async (req, res) => {
  try {
    const { event, error } = readEvent(req.body);
    if (error) return res.status(400).json({ message: error });
    res.status(201).json(await CalendarEvent.create({ ...event, userId: req.user._id }));
  } catch (error) {
    fail(res, error, 'Could not save the event');
  }
};

export const updateEvent = async (req, res) => {
  try {
    const doc = await findOwn(req);
    if (!doc) return res.status(404).json({ message: 'Event not found' });
    const { event, error } = readEvent(req.body, doc.toObject());
    if (error) return res.status(400).json({ message: error });
    doc.set(event);
    res.json(await doc.save());
  } catch (error) {
    fail(res, error, 'Could not save the event');
  }
};

export const deleteEvent = async (req, res) => {
  try {
    const doc = await findOwn(req);
    if (!doc) return res.status(404).json({ message: 'Event not found' });
    await doc.deleteOne();
    res.json({ message: 'Event deleted', id: req.params.id });
  } catch (error) {
    fail(res, error, 'Could not delete the event');
  }
};
