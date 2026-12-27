import { User } from '../models/User.js';
import { readPreferences } from '../utils/preferences.js';

// @desc    The account's revision: it goes up with every change made on any device
// @route   GET /api/sync
// @access  Private
export const getRevision = (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json({ revision: req.user.syncRevision || 0 });
};

// @desc    Settings that follow the account
// @route   GET /api/sync/preferences
// @access  Private
export const getPreferences = (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json(req.user.preferences || {});
};

// @desc    Change some of them; the others stay as they are
// @route   PATCH /api/sync/preferences
// @access  Private
export const updatePreferences = async (req, res) => {
  try {
    const changes = readPreferences(req.body);
    if (!Object.keys(changes).length) return res.status(400).json({ message: 'No settings to save' });

    const user = await User.findByIdAndUpdate(
      req.user._id,
      { $set: Object.fromEntries(Object.entries(changes).map(([name, value]) => [`preferences.${name}`, value])) },
      { returnDocument: 'after' }
    );
    res.json(user?.preferences || {});
  } catch (error) {
    res.status(500).json({ message: error.message || 'Failed to save settings' });
  }
};
