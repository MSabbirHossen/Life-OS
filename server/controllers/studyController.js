import { syncAutoHabits } from '../utils/autoHabits.js';
import { StudySession } from '../models/StudySession.js';
import { StudyTopic } from '../models/StudyTopic.js';
import { TimeLog } from '../models/TimeLog.js';
import { Goal } from '../models/Goal.js';
import { Habit } from '../models/Habit.js';
import { studyFromTime } from '../utils/studyTime.js';
import { findOwnedDocument, isEmptyReference, ownedIdOrNone, sendOwnershipError } from '../utils/ownership.js';

const TOPIC_FIELDS = 'title subject completedChapters totalChapters status';

// Populates the session's topic only when it belongs to the same user.
const ownTopicPopulate = (userId) => ({ path: 'topicId', select: TOPIC_FIELDS, match: { userId } });

export const getStudySessions = async (req, res) => {
  try {
    const { date, from, to } = req.query;
    const filter = { userId: req.user._id };

    if (date) {
      filter.date = date;
    } else if (from || to) {
      filter.date = {};
      if (from) filter.date.$gte = from;
      if (to) filter.date.$lte = to;
    }

    const sessions = await StudySession.find(filter)
      .populate(ownTopicPopulate(req.user._id))
      .sort({ date: -1, createdAt: -1 });
    res.json(sessions);
  } catch (error) {
    res.status(500).json({ message: error.message || 'Failed to fetch study sessions' });
  }
};

// @desc    A day's study written on the Time page that no session covers
// @route   GET /api/study/from-time?date=YYYY-MM-DD
// @access  Private
export const getStudyFromTime = async (req, res) => {
  try {
    const { date } = req.query;
    if (typeof date !== 'string' || !date) return res.status(400).json({ message: 'Date is required' });
    const userId = req.user._id;
    const [sessions, logs] = await Promise.all([
      StudySession.find({ userId, date }).lean(),
      TimeLog.find({ userId, date, category: 'Study' }).sort({ startTime: 1 }).lean(),
    ]);
    res.json(studyFromTime(sessions, logs));
  } catch (error) {
    res.status(500).json({ message: error.message || 'Failed to fetch study sessions' });
  }
};

export const createStudySession = async (req, res) => {
  try {
    const { date, subject, resource, durationMinutes, duration, startTime, endTime, topicId, progressPercent, goalId, habitId, notes } = req.body;
    const finalDuration = durationMinutes !== undefined ? durationMinutes : duration;
    if (!date || !finalDuration) {
      return res.status(400).json({ message: 'Date and duration are required' });
    }

    let finalSubject = subject?.trim();
    let topicDoc = null;
    if (!isEmptyReference(topicId)) {
      topicDoc = await findOwnedDocument(StudyTopic, topicId, req.user._id, 'Study topic');
    }
    if (topicDoc) {
      if (!finalSubject) finalSubject = topicDoc.subject;
      if (topicDoc.status === 'backlog') {
        topicDoc.status = 'in_progress';
        await topicDoc.save();
      }
    }

    if (!finalSubject) {
      return res.status(400).json({ message: 'Subject is required' });
    }

    const ownGoalId = await ownedIdOrNone(Goal, goalId, req.user._id, 'Goal');
    const ownHabitId = await ownedIdOrNone(Habit, habitId, req.user._id, 'Habit');

    const session = await StudySession.create({
      userId: req.user._id,
      date,
      subject: finalSubject,
      resource: resource?.trim() || '',
      durationMinutes: Number(finalDuration),
      startTime: startTime || '',
      endTime: endTime || '',
      topicId: topicDoc ? topicDoc._id : undefined,
      progressPercent: Number(progressPercent) || 0,
      goalId: ownGoalId,
      habitId: ownHabitId,
      notes: notes?.trim() || '',
    });
    await syncAutoHabits(req.user._id, ['study'], [date]);

    const populated = await StudySession.findById(session._id).populate(ownTopicPopulate(req.user._id));
    res.status(201).json(populated);
  } catch (error) {
    if (sendOwnershipError(res, error)) return;
    res.status(500).json({ message: error.message || 'Failed to log study session' });
  }
};

export const getSubjects = async (req, res) => {
  try {
    const { q } = req.query;
    const filter = { userId: req.user._id };
    if (q) {
      filter.subject = { $regex: q, $options: 'i' };
    }

    const sessionSubjects = await StudySession.distinct('subject', filter);
    const topicSubjects = await StudyTopic.distinct('subject', filter);
    const combined = Array.from(new Set([...sessionSubjects, ...topicSubjects]));
    res.json(combined);
  } catch (error) {
    res.status(500).json({ message: error.message || 'Failed to fetch subjects' });
  }
};

export const updateStudySession = async (req, res) => {
  try {
    const session = await StudySession.findOne({ _id: req.params.id, userId: req.user._id });
    if (!session) return res.status(404).json({ message: 'Study session not found' });

    const { date, subject, resource, durationMinutes, duration, startTime, endTime, topicId, progressPercent, goalId, habitId, notes } = req.body;

    const oldDate = session.date;
    if (date) session.date = date;
    if (subject) session.subject = subject.trim();
    if (resource !== undefined) session.resource = resource.trim();
    const finalDuration = durationMinutes !== undefined ? durationMinutes : duration;
    if (finalDuration !== undefined) session.durationMinutes = Number(finalDuration);
    if (startTime !== undefined) session.startTime = startTime;
    if (endTime !== undefined) session.endTime = endTime;
    if (topicId !== undefined) {
      session.topicId = isEmptyReference(topicId)
        ? undefined
        : (await findOwnedDocument(StudyTopic, topicId, req.user._id, 'Study topic'))._id;
    }
    if (progressPercent !== undefined) session.progressPercent = Number(progressPercent) || 0;
    if (goalId !== undefined) session.goalId = await ownedIdOrNone(Goal, goalId, req.user._id, 'Goal');
    if (habitId !== undefined) session.habitId = await ownedIdOrNone(Habit, habitId, req.user._id, 'Habit');
    if (notes !== undefined) session.notes = notes.trim();

    await session.save();
    await syncAutoHabits(req.user._id, ['study'], [oldDate, session.date]);
    const populated = await StudySession.findById(session._id).populate(ownTopicPopulate(req.user._id));
    res.json(populated);
  } catch (error) {
    if (sendOwnershipError(res, error)) return;
    res.status(500).json({ message: error.message || 'Failed to update study session' });
  }
};

export const deleteStudySession = async (req, res) => {
  try {
    const session = await StudySession.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
    if (!session) return res.status(404).json({ message: 'Study session not found' });
    await syncAutoHabits(req.user._id, ['study'], [session.date]);
    res.json({ message: 'Study session deleted successfully', id: req.params.id });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Failed to delete session' });
  }
};

// --- Study Backlog / Topics Endpoints ---

export const getStudyTopics = async (req, res) => {
  try {
    const { subject, status } = req.query;
    const filter = { userId: req.user._id };
    if (subject && subject !== 'all') filter.subject = subject;
    if (status && status !== 'all') filter.status = status;

    const topics = await StudyTopic.find(filter).sort({ createdAt: -1 });
    res.json(topics);
  } catch (error) {
    res.status(500).json({ message: error.message || 'Failed to fetch study topics' });
  }
};

export const createStudyTopic = async (req, res) => {
  try {
    const { subject, title, status, totalChapters, completedChapters, subtopics, targetDate, linkedGoalId, notes } = req.body;
    if (!subject || !title) {
      return res.status(400).json({ message: 'Subject and topic/chapter title are required' });
    }

    const total = Math.max(1, Number(totalChapters) || 1);
    const completed = Math.max(0, Math.min(total, Number(completedChapters) || 0));
    let initialStatus = status || 'backlog';
    if (completed >= total) initialStatus = 'completed';
    else if (completed > 0 && initialStatus === 'backlog') initialStatus = 'in_progress';

    // Format subtopics if passed as array of strings or objects
    let formattedSubtopics = [];
    if (Array.isArray(subtopics)) {
      formattedSubtopics = subtopics.map((st) =>
        typeof st === 'string' ? { title: st.trim(), completed: false } : { title: st.title?.trim() || '', completed: !!st.completed }
      ).filter((st) => st.title.length > 0);
    }

    const ownLinkedGoalId = await ownedIdOrNone(Goal, linkedGoalId, req.user._id, 'Goal');

    const topic = await StudyTopic.create({
      userId: req.user._id,
      subject: subject.trim(),
      title: title.trim(),
      status: initialStatus,
      totalChapters: total,
      completedChapters: completed,
      subtopics: formattedSubtopics,
      targetDate: targetDate || '',
      linkedGoalId: ownLinkedGoalId,
      notes: notes?.trim() || '',
    });

    res.status(201).json(topic);
  } catch (error) {
    if (sendOwnershipError(res, error)) return;
    res.status(500).json({ message: error.message || 'Failed to create study topic' });
  }
};

export const updateStudyTopic = async (req, res) => {
  try {
    const topic = await StudyTopic.findOne({ _id: req.params.id, userId: req.user._id });
    if (!topic) return res.status(404).json({ message: 'Study topic not found' });

    const { subject, title, status, totalChapters, completedChapters, subtopics, targetDate, linkedGoalId, notes, deltaChapter } = req.body;

    if (subject) topic.subject = subject.trim();
    if (title) topic.title = title.trim();
    if (targetDate !== undefined) topic.targetDate = targetDate;
    if (linkedGoalId !== undefined) topic.linkedGoalId = await ownedIdOrNone(Goal, linkedGoalId, req.user._id, 'Goal');
    if (notes !== undefined) topic.notes = notes.trim();

    if (totalChapters !== undefined) {
      topic.totalChapters = Math.max(1, Number(totalChapters) || 1);
    }

    // Quick stepper delta support
    if (deltaChapter !== undefined) {
      topic.completedChapters = Math.max(0, Math.min(topic.totalChapters, topic.completedChapters + Number(deltaChapter)));
    } else if (completedChapters !== undefined) {
      topic.completedChapters = Math.max(0, Math.min(topic.totalChapters, Number(completedChapters) || 0));
    }

    if (Array.isArray(subtopics)) {
      topic.subtopics = subtopics.map((st) =>
        typeof st === 'string' ? { title: st.trim(), completed: false } : { title: st.title?.trim() || '', completed: !!st.completed }
      ).filter((st) => st.title.length > 0);
    }

    // Automatically update status based on chapter completion
    if (topic.completedChapters >= topic.totalChapters) {
      topic.status = 'completed';
    } else if (topic.completedChapters > 0 && (!status || status === 'backlog')) {
      topic.status = 'in_progress';
    } else if (status) {
      topic.status = status;
    }

    await topic.save();
    res.json(topic);
  } catch (error) {
    if (sendOwnershipError(res, error)) return;
    res.status(500).json({ message: error.message || 'Failed to update study topic' });
  }
};

export const deleteStudyTopic = async (req, res) => {
  try {
    const topic = await StudyTopic.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
    if (!topic) return res.status(404).json({ message: 'Study topic not found' });
    res.json({ message: 'Study topic deleted successfully', id: req.params.id });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Failed to delete study topic' });
  }
};
