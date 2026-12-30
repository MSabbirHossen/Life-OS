import { syncAutoHabits } from '../utils/autoHabits.js';
import { IntermittentFast } from '../models/IntermittentFast.js';
import { fastResult, fastStreak } from '../utils/fasting.js';

const COUNT_OF = { completed: 'completedCount', partial: 'partialCount', early_ended: 'earlyEndedCount' };
const oneDecimal = (n) => Math.round(n * 10) / 10;
const isDate = (value) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);

const getOrCreateFastingRecord = async (userId) => {
  let doc = await IntermittentFast.findOne({ userId });
  if (!doc) {
    doc = await IntermittentFast.create({
      userId,
      activeState: {
        isActive: false,
        startTime: null,
        protocolId: '16:8',
        targetHours: 16,
      },
      stats: {
        completedCount: 0,
        partialCount: 0,
        earlyEndedCount: 0,
        streak: 0,
        totalHoursFasted: 0,
        lastCompletedDate: null,
      },
      history: [],
    });
  }
  return doc;
};

// @desc    Get user's live fasting timer state & cumulative stats
// @route   GET /api/fasting
// @access  Private
export const getFastingData = async (req, res) => {
  try {
    const doc = await getOrCreateFastingRecord(req.user._id);
    return res.json({
      activeState: doc.activeState,
      stats: doc.stats,
      history: doc.history || [],
    });
  } catch (error) {
    console.error('Error fetching fasting data:', error);
    return res.status(500).json({ message: error.message || 'Failed to fetch fasting data' });
  }
};

// @desc    Update live active fasting timer state (start, cancel, reset timer)
// @route   PUT /api/fasting/state
// @access  Private
export const updateActiveState = async (req, res) => {
  try {
    const { isActive, startTime, protocolId, targetHours } = req.body;
    const doc = await getOrCreateFastingRecord(req.user._id);

    if (isActive !== undefined) doc.activeState.isActive = Boolean(isActive);
    if (startTime !== undefined) doc.activeState.startTime = startTime;
    if (protocolId !== undefined) doc.activeState.protocolId = protocolId;
    if (targetHours !== undefined) doc.activeState.targetHours = Number(targetHours) || 16;

    await doc.save();
    return res.json({
      activeState: doc.activeState,
      stats: doc.stats,
      history: doc.history || [],
    });
  } catch (error) {
    console.error('Error updating fasting state:', error);
    return res.status(500).json({ message: error.message || 'Failed to update fasting state' });
  }
};

// @desc    Record an ended fast, update statistics, append to history, and reset active timer
// @route   POST /api/fasting/record
// @access  Private
export const recordEndedFast = async (req, res) => {
  try {
    const { protocolId = '16:8', targetHours = 16, startTime, endTime = new Date().toISOString(), date, endChecked } = req.body;
    const doc = await getOrCreateFastingRecord(req.user._id);
    const { actualHours, percentCompleted, status, statusLabel } = fastResult({ startTime, endTime, targetHours });

    // The day it ended where the user is; older apps do not send it.
    const endDate = isDate(date) ? date : new Date(endTime).toISOString().split('T')[0];

    if (status === 'completed') {
      const last = doc.stats.lastCompletedDate;
      const diffDays = last ? Math.round((Date.parse(endDate) - Date.parse(last)) / 86400000) : null;
      if (diffDays === 1) doc.stats.streak = (doc.stats.streak || 0) + 1;
      else if (diffDays === null || diffDays > 1) doc.stats.streak = 1;
      if (diffDays === null || diffDays > 0) doc.stats.lastCompletedDate = endDate;
    }
    doc.stats[COUNT_OF[status]] = (doc.stats[COUNT_OF[status]] || 0) + 1;
    doc.stats.totalHoursFasted = oneDecimal((doc.stats.totalHoursFasted || 0) + actualHours);

    const logEntry = {
      id: `fast_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      date: endDate,
      startTime: new Date(startTime).toISOString(),
      endTime: new Date(endTime).toISOString(),
      protocolId,
      targetHours: Number(targetHours) || 16,
      actualHours,
      percentCompleted,
      status,
      statusLabel,
      ...(endChecked === true && { endChecked: true }),
    };

    doc.history = [logEntry, ...(doc.history || [])].slice(0, 50);

    // Turn off active state
    doc.activeState.isActive = false;
    doc.activeState.startTime = null;

    await doc.save();
    await syncAutoHabits(req.user._id, ['fasting'], [endDate]);

    return res.json({
      status,
      statusLabel,
      actualHours,
      percentCompleted,
      activeState: doc.activeState,
      stats: doc.stats,
      entry: logEntry,
      history: doc.history,
    });
  } catch (error) {
    console.error('Error recording ended fast:', error);
    return res.status(500).json({ message: error.message || 'Failed to record ended fast' });
  }
};

// @desc    Set the real end of a fast whose timer was left running
// @route   PUT /api/fasting/history/:id
// @access  Private
export const correctFast = async (req, res) => {
  try {
    const { endTime, date } = req.body;
    const doc = await getOrCreateFastingRecord(req.user._id);
    const entry = doc.history.find((f) => f.id === req.params.id);
    if (!entry) return res.status(404).json({ message: 'Fast not found' });

    const end = new Date(endTime).getTime();
    if (!(end > new Date(entry.startTime).getTime()) || end > Date.now()) {
      return res.status(400).json({ message: 'The end must be after the start and not in the future' });
    }

    const old = { hours: entry.actualHours || 0, status: entry.status, date: entry.date };
    const endIso = new Date(end).toISOString();
    Object.assign(entry, fastResult({ startTime: entry.startTime, endTime: endIso, targetHours: entry.targetHours }), {
      endTime: endIso,
      endChecked: true,
      date: isDate(date) ? date : endIso.split('T')[0],
    });

    const { stats } = doc;
    stats.totalHoursFasted = Math.max(0, oneDecimal((stats.totalHoursFasted || 0) - old.hours + entry.actualHours));
    if (old.status !== entry.status) {
      if (COUNT_OF[old.status]) stats[COUNT_OF[old.status]] = Math.max(0, (stats[COUNT_OF[old.status]] || 0) - 1);
      stats[COUNT_OF[entry.status]] = (stats[COUNT_OF[entry.status]] || 0) + 1;
    }
    // Days in a row change only if the streak ended with this fast.
    if (old.status === 'completed' && old.date === stats.lastCompletedDate) Object.assign(stats, fastStreak(doc.history));

    await doc.save();
    await syncAutoHabits(req.user._id, ['fasting'], [old.date, entry.date]);
    return res.json({ activeState: doc.activeState, stats: doc.stats, history: doc.history });
  } catch (error) {
    console.error('Error correcting fast:', error);
    return res.status(500).json({ message: error.message || 'Failed to correct the fast' });
  }
};

// @desc    Manually adjust completed, partial, or early_ended counters
// @route   POST /api/fasting/adjust
// @access  Private
export const adjustFastingCount = async (req, res) => {
  try {
    const { type, delta = 1 } = req.body;
    const doc = await getOrCreateFastingRecord(req.user._id);

    if (type === 'completed') {
      doc.stats.completedCount = Math.max(0, (doc.stats.completedCount || 0) + delta);
      if (delta > 0 && doc.stats.streak === 0) {
        doc.stats.streak = 1;
      }
    } else if (type === 'partial') {
      doc.stats.partialCount = Math.max(0, (doc.stats.partialCount || 0) + delta);
    } else if (type === 'early_ended') {
      doc.stats.earlyEndedCount = Math.max(0, (doc.stats.earlyEndedCount || 0) + delta);
    }

    await doc.save();
    return res.json({
      activeState: doc.activeState,
      stats: doc.stats,
      history: doc.history || [],
    });
  } catch (error) {
    console.error('Error adjusting fasting count:', error);
    return res.status(500).json({ message: error.message || 'Failed to adjust count' });
  }
};

// @desc    Reset all fasting stats and active timer
// @route   POST /api/fasting/reset
// @access  Private
export const resetFastingData = async (req, res) => {
  try {
    const doc = await getOrCreateFastingRecord(req.user._id);
    doc.activeState = {
      isActive: false,
      startTime: null,
      protocolId: '16:8',
      targetHours: 16,
    };
    doc.stats = {
      completedCount: 0,
      partialCount: 0,
      earlyEndedCount: 0,
      streak: 0,
      totalHoursFasted: 0,
      lastCompletedDate: null,
    };
    doc.history = [];

    await doc.save();
    return res.json({
      activeState: doc.activeState,
      stats: doc.stats,
      history: [],
    });
  } catch (error) {
    console.error('Error resetting fasting data:', error);
    return res.status(500).json({ message: error.message || 'Failed to reset fasting data' });
  }
};

// @desc    Sync / merge client local storage with server state (e.g. after login)
// @route   POST /api/fasting/sync
// @access  Private
export const syncFastingData = async (req, res) => {
  try {
    const { activeState, stats, history } = req.body;
    const doc = await getOrCreateFastingRecord(req.user._id);

    // If server doc is empty but client has stats, populate server doc
    const isServerEmpty = !doc.activeState.isActive && doc.stats.completedCount === 0 && doc.stats.totalHoursFasted === 0;

    if (isServerEmpty && stats && (stats.completedCount > 0 || stats.totalHoursFasted > 0 || activeState?.isActive)) {
      if (activeState) doc.activeState = { ...doc.activeState.toObject(), ...activeState };
      if (stats) doc.stats = { ...doc.stats.toObject(), ...stats };
      if (Array.isArray(history) && history.length > 0) doc.history = history.slice(0, 50);
      await doc.save();
    }

    return res.json({
      activeState: doc.activeState,
      stats: doc.stats,
      history: doc.history || [],
    });
  } catch (error) {
    console.error('Error syncing fasting data:', error);
    return res.status(500).json({ message: error.message || 'Failed to sync fasting data' });
  }
};
