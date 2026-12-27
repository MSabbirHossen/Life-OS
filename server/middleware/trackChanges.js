import { User } from '../models/User.js';

export const REVISION_HEADER = 'X-Sync-Revision';
const CHANGES = ['POST', 'PUT', 'PATCH', 'DELETE'];

// Every change a signed-in user makes raises the account's revision, which is
// what their other devices watch (GET /api/sync). It is raised before the answer
// goes out: a serverless function may stop right after answering. The answer
// carries the new number, so the device that made the change knows it as its own.
export const trackChanges = (req, res, next) => {
  if (!CHANGES.includes(req.method)) return next();

  const send = res.json.bind(res);
  res.json = (body) => {
    // Refused requests (4xx) changed nothing; a failure (5xx) may have changed a part.
    const refused = res.statusCode >= 400 && res.statusCode < 500;
    // Set by `protect`, so sign-in routes are left out.
    if (!req.user || refused) return send(body);

    User.findByIdAndUpdate(
      req.user._id,
      { $inc: { syncRevision: 1 } },
      { returnDocument: 'after', timestamps: false, projection: { syncRevision: 1 } }
    )
      .then((user) => user && res.set(REVISION_HEADER, String(user.syncRevision)))
      // The change itself is saved; it must not be reported as failed.
      .catch((err) => console.error('[Sync]: could not raise the revision -', err.message))
      .then(() => send(body))
      .catch(next);
    return res;
  };
  next();
};
