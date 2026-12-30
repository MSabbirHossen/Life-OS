import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';
import { getJwtSecret, JWT_ALGORITHM } from '../config/jwt.js';

export const protect = async (req, res, next) => {
  let token;

  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith('Bearer')
  ) {
    token = req.headers.authorization.split(' ')[1];

    let secret;
    try {
      secret = getJwtSecret();
    } catch (configError) {
      // 503, not 401: a server misconfiguration must not make clients discard valid sessions.
      console.error('[Auth Middleware Config Error]:', configError.reason || configError.message);
      return res.status(503).json({ message: 'Authentication is temporarily unavailable' });
    }

    let decoded;
    try {
      decoded = jwt.verify(token, secret, { algorithms: [JWT_ALGORITHM] });
    } catch (jwtError) {
      console.warn('[Auth Middleware Notice]: JWT verification failed -', jwtError.message);
      return res.status(401).json({ message: 'Not authorized, token invalid or expired' });
    }

    try {
      req.user = await User.findById(decoded.id).select('-passwordHash');
      if (!req.user) {
        return res.status(401).json({ message: 'User no longer exists' });
      }
      // Tokens issued before sessionVersion existed carry no version and count as 0.
      if ((decoded.v || 0) !== (req.user.sessionVersion || 0)) {
        return res.status(401).json({ message: 'Session ended, please sign in again' });
      }
      req.googleAt = decoded.ga;
      return next();
    } catch (dbError) {
      console.error('[Auth Middleware DB Error]:', dbError.message);
      return res.status(503).json({
        message: 'Database temporarily unavailable, please retry',
        error: dbError.message,
      });
    }
  }

  if (!token) {
    return res.status(401).json({ message: 'Not authorized, no token provided' });
  }
};
