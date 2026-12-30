import jwt from 'jsonwebtoken';
import { verifyGoogleIdentity, GoogleAuthError } from '../utils/googleIdentity.js';
import { User } from '../models/User.js';
import { getJwtSecret, JWT_ALGORITHM } from '../config/jwt.js';

const generateToken = (user) => {
  return jwt.sign({ id: user._id, v: user.sessionVersion || 0 }, getJwtSecret(), {
    algorithm: JWT_ALGORITHM,
    expiresIn: '3650d',
  });
};

// @desc    Register a new user with email & password
// @route   POST /api/auth/register
// @access  Public
export const registerUser = async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ message: 'Please provide name, email, and password' });
    }

    if (password.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const userExists = await User.findOne({ email: normalizedEmail });

    if (userExists) {
      return res.status(400).json({ message: 'An account already exists with this email' });
    }

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      passwordHash: password,
      authProvider: 'email',
    });

    if (user) {
      res.status(201).json({
        _id: user._id,
        name: user.name,
        email: user.email,
        avatar: user.avatar || '',
        theme: user.theme,
        timezone: user.timezone,
        authProvider: user.authProvider,
        dailyCalorieGoal: user.dailyCalorieGoal,
        weightGoal: user.weightGoal,
        screenTimeGoalMinutes: user.screenTimeGoalMinutes,
        dailyStudyMinutesGoal: user.dailyStudyMinutesGoal,
        currency: user.currency || 'USD',
        token: generateToken(user),
      });
    } else {
      res.status(400).json({ message: 'Invalid user data' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message || 'Server error' });
  }
};

// @desc    Authenticate user with email & password
// @route   POST /api/auth/login
// @access  Public
export const loginUser = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: 'Please provide email and password' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail });

    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    // Check if account has no password set (registered exclusively with Google)
    if (!user.passwordHash && user.googleId) {
      return res.status(400).json({
        message: 'This account was registered using Google. Please click "Continue with Google" to sign in.',
      });
    }

    const isMatch = await user.matchPassword(password);
    if (isMatch) {
      res.json({
        _id: user._id,
        name: user.name,
        email: user.email,
        avatar: user.avatar || '',
        theme: user.theme,
        timezone: user.timezone,
        authProvider: user.authProvider,
        dailyCalorieGoal: user.dailyCalorieGoal,
        weightGoal: user.weightGoal,
        screenTimeGoalMinutes: user.screenTimeGoalMinutes,
        dailyStudyMinutesGoal: user.dailyStudyMinutesGoal,
        currency: user.currency || 'USD',
        token: generateToken(user),
      });
    } else {
      res.status(401).json({ message: 'Invalid email or password' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message || 'Server error' });
  }
};

// @desc    Authenticate or register user with Google OAuth
// @route   POST /api/auth/google
// @access  Public
export const googleAuth = async (req, res) => {
  try {
    const { credential, accessToken } = req.body || {};

    // Only a cryptographically verified Google identity is accepted. Client-supplied emails,
    // profile objects and unverified token payloads are never trusted.
    let identity;
    try {
      identity = await verifyGoogleIdentity({ credential, accessToken });
    } catch (err) {
      if (err instanceof GoogleAuthError) {
        console.warn('[Google Auth Rejected]:', err.message);
        return res.status(err.status).json({ message: err.message });
      }
      throw err;
    }

    const googleId = identity.sub;
    const email = identity.email;

    // Extract cleanest possible non-empty name from available sources
    let extractedName = '';
    if (identity.name.trim()) {
      extractedName = identity.name.trim();
    } else if (identity.givenName.trim()) {
      extractedName = `${identity.givenName.trim()} ${identity.familyName.trim()}`.trim();
    } else if (typeof req.body.name === 'string' && req.body.name.trim()) {
      extractedName = req.body.name.trim();
    } else if (email && email.includes('@')) {
      const prefix = email.split('@')[0];
      extractedName = prefix.charAt(0).toUpperCase() + prefix.slice(1);
    } else {
      extractedName = 'Google User';
    }

    const picture = identity.picture;

    // Match by Google subject first; fall back to the (Google-verified) email for linking.
    let user = await User.findOne({ googleId });
    if (!user) {
      user = await User.findOne({ email });
      if (user && user.googleId && user.googleId !== googleId) {
        return res.status(409).json({
          message: 'This email is already linked to a different Google account.',
        });
      }
    }

    if (user) {
      // Ensure existing user has a valid, non-empty name and link Google ID
      let changed = false;
      if (!user.name || (typeof user.name === 'string' && !user.name.trim())) {
        user.name = extractedName;
        changed = true;
      }
      if (!user.googleId && googleId) {
        // Nobody proved they own this email until now: whoever registered it, or changed their
        // profile to it, may be someone else. Google has verified the owner, so the old password
        // and every earlier session stop working.
        user.googleId = googleId;
        user.authProvider = 'google';
        user.passwordHash = undefined;
        user.sessionVersion = (user.sessionVersion || 0) + 1;
        changed = true;
      }
      if (!user.avatar && picture) {
        user.avatar = picture;
        changed = true;
      }
      if (changed) {
        await user.save();
      }
    } else {
      // Create new user linked with Google
      user = await User.create({
        name: extractedName,
        email,
        googleId,
        avatar: picture,
        authProvider: 'google',
      });
    }

    res.json({
      _id: user._id,
      name: user.name,
      email: user.email,
      avatar: user.avatar || '',
      theme: user.theme,
      timezone: user.timezone,
      authProvider: user.authProvider,
      dailyCalorieGoal: user.dailyCalorieGoal,
      weightGoal: user.weightGoal,
      screenTimeGoalMinutes: user.screenTimeGoalMinutes,
      dailyStudyMinutesGoal: user.dailyStudyMinutesGoal,
      currency: user.currency || 'USD',
      token: generateToken(user),
    });
  } catch (error) {
    console.error('[Google Auth Error]:', error);
    res.status(500).json({ message: error.message || 'Google authentication failed' });
  }
};

// @desc    Get current user profile
// @route   GET /api/auth/profile
// @access  Private
export const getUserProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);

    if (user) {
      res.json({
        _id: user._id,
        name: user.name,
        email: user.email,
        avatar: user.avatar || '',
        theme: user.theme,
        timezone: user.timezone,
        authProvider: user.authProvider,
        dailyCalorieGoal: user.dailyCalorieGoal,
        weightGoal: user.weightGoal,
        screenTimeGoalMinutes: user.screenTimeGoalMinutes,
        dailyStudyMinutesGoal: user.dailyStudyMinutesGoal,
        currency: user.currency || 'USD',
        token: generateToken(user),
      });
    } else {
      res.status(404).json({ message: 'User not found' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message || 'Server error' });
  }
};

// @desc    Update user profile
// @route   PUT /api/auth/profile
// @access  Private
export const updateUserProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);

    if (user) {
      user.name = req.body.name || user.name;
      user.email = req.body.email ? req.body.email.trim().toLowerCase() : user.email;
      user.theme = req.body.theme || user.theme;
      user.timezone = req.body.timezone || user.timezone;
      if (req.body.avatar) user.avatar = req.body.avatar;
      if (req.body.dailyCalorieGoal) user.dailyCalorieGoal = req.body.dailyCalorieGoal;
      // Apps that are not updated yet send it with every save.
      if (req.body.weightGoal && Number(req.body.weightGoal) !== user.weightGoal) {
        user.weightGoal = req.body.weightGoal;
        user.set('body.targetWeightKg', req.body.weightGoal);
      }
      if (req.body.screenTimeGoalMinutes) user.screenTimeGoalMinutes = req.body.screenTimeGoalMinutes;
      if (req.body.dailyStudyMinutesGoal) user.dailyStudyMinutesGoal = req.body.dailyStudyMinutesGoal;
      if (req.body.currency) user.currency = req.body.currency.trim().toUpperCase();

      if (req.body.password) {
        user.passwordHash = req.body.password;
      }

      const updatedUser = await user.save();

      res.json({
        _id: updatedUser._id,
        name: updatedUser.name,
        email: updatedUser.email,
        avatar: updatedUser.avatar || '',
        theme: updatedUser.theme,
        timezone: updatedUser.timezone,
        authProvider: updatedUser.authProvider,
        dailyCalorieGoal: updatedUser.dailyCalorieGoal,
        weightGoal: updatedUser.weightGoal,
        screenTimeGoalMinutes: updatedUser.screenTimeGoalMinutes,
        dailyStudyMinutesGoal: updatedUser.dailyStudyMinutesGoal,
        currency: updatedUser.currency || 'USD',
        token: generateToken(updatedUser),
      });
    } else {
      res.status(404).json({ message: 'User not found' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message || 'Server error' });
  }
};
