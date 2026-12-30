import mongoose from 'mongoose';
import { CalendarEvent } from '../models/CalendarEvent.js';
import { eventFingerprint, isDate, readEvent } from '../utils/calendarEvents.js';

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
    // A one-time event from Google that is done stays saved, so the next import
    // doesn't bring it back, but it is no longer sent.
    res.json(events.filter((e) => e.repeat !== 'none' || !e.doneDates?.includes(e.startDate)));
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

// Marks one day of an event as done, which takes it off the calendar. A one-time
// event is deleted, unless it came from Google and would return with the next import.
export const completeEvent = async (req, res) => {
  try {
    const { date } = req.body || {};
    if (!isDate(date)) return res.status(400).json({ message: 'Choose a valid date' });
    const doc = await findOwn(req);
    if (!doc) return res.status(404).json({ message: 'Event not found' });
    if (doc.repeat === 'none' && !doc.google?.id) await doc.deleteOne();
    else await CalendarEvent.updateOne({ _id: doc._id, userId: req.user._id }, { $addToSet: { doneDates: date } });
    res.json({ message: 'Event marked as done', id: req.params.id });
  } catch (error) {
    fail(res, error, 'Could not save the event');
  }
};

const IMPORT_LIMIT = 500;
const isKey = (value) => typeof value === 'string' && value.length > 0 && value.length <= 1024;
const isChanged = (doc) => eventFingerprint(doc) !== doc.google.fingerprint;

// Events the app read from Google Calendar. One that is here already is updated,
// unless the user has changed it in Life OS.
export const importEvents = async (req, res) => {
  try {
    const { run, events } = req.body || {};
    if (!isKey(run) || !Array.isArray(events) || events.length > IMPORT_LIMIT) {
      return res.status(400).json({ message: 'These events could not be read' });
    }
    const userId = req.user._id;
    const keyOf = (calendar, id) => JSON.stringify([calendar, id]);
    const ready = new Map();
    let skipped = 0;
    for (const item of events) {
      const { event } = isKey(item?.googleCalendar) && isKey(item.googleId) ? readEvent(item) : {};
      if (event) ready.set(keyOf(item.googleCalendar, item.googleId), { event, calendar: item.googleCalendar, id: item.googleId });
      else skipped += 1;
    }

    const saved = await CalendarEvent.find({ userId, 'google.id': { $in: [...ready.values()].map((r) => r.id) } }).lean();
    const known = new Map(saved.map((doc) => [keyOf(doc.google.calendar, doc.google.id), doc]));
    const counts = { added: 0, updated: 0, kept: 0, skipped };
    const writes = [];
    for (const [key, { event, calendar, id }] of ready) {
      const doc = known.get(key);
      const fingerprint = eventFingerprint(event);
      const google = { calendar, id, run, fingerprint };
      if (!doc) {
        counts.added += 1;
        writes.push({ insertOne: { document: { ...event, userId, google } } });
      } else if (isChanged(doc)) {
        counts.kept += 1;
        writes.push({ updateOne: { filter: { _id: doc._id, userId }, update: { $set: { 'google.run': run } } } });
      } else {
        if (fingerprint !== doc.google.fingerprint) counts.updated += 1;
        writes.push({ updateOne: { filter: { _id: doc._id, userId }, update: { $set: { ...event, google } } } });
      }
    }
    if (writes.length) await CalendarEvent.bulkWrite(writes, { ordered: false });
    res.json(counts);
  } catch (error) {
    fail(res, error, 'Could not save the imported events');
  }
};

// After a complete import: takes out events that are gone from those Google
// calendars. Ones the user changed stay, and so do single days before `from`,
// which the import may not have looked at.
export const finishImport = async (req, res) => {
  try {
    const { run, calendars, from } = req.body || {};
    if (!isKey(run) || !isDate(from) || !Array.isArray(calendars) || !calendars.every(isKey)) {
      return res.status(400).json({ message: 'This import could not be finished' });
    }
    const userId = req.user._id;
    const gone = await CalendarEvent.find({
      userId,
      'google.calendar': { $in: calendars },
      'google.run': { $ne: run },
      $or: [{ startDate: { $gte: from } }, { repeat: { $ne: 'none' } }],
    }).lean();
    const ids = gone.filter((doc) => !isChanged(doc)).map((doc) => doc._id);
    const { deletedCount } = await CalendarEvent.deleteMany({ _id: { $in: ids }, userId });
    res.json({ removed: deletedCount });
  } catch (error) {
    fail(res, error, 'Could not finish the import');
  }
};
