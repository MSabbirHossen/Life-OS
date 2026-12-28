import mongoose from 'mongoose';

// Client-supplied document IDs are never proof of ownership: every reference to another
// user-owned document is checked against the authenticated user (req.user._id).

export class OwnershipError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'OwnershipError';
    this.status = status;
  }
}

const OBJECT_ID_PATTERN = /^[a-f\d]{24}$/i;

// Accepts a 24-hex string, an ObjectId, or an object carrying one of those as _id.
const toObjectIdString = (value) => {
  const raw = value && typeof value === 'object' && !(value instanceof mongoose.Types.ObjectId) ? value._id : value;
  if (raw instanceof mongoose.Types.ObjectId) return raw.toString();
  if (typeof raw === 'string' && OBJECT_ID_PATTERN.test(raw)) return raw;
  return null;
};

// Empty values ('' / null / undefined) mean "no reference" (existing API behaviour).
export const isEmptyReference = (value) => value === undefined || value === null || value === '';

// Returns the caller's document, or throws 400 (malformed) / 404 (missing or not theirs).
// Missing and foreign documents produce the same response so existence is not revealed.
export const findOwnedDocument = async (Model, value, userId, label) => {
  const id = toObjectIdString(value);
  if (!id) throw new OwnershipError(`Invalid ${label} id`, 400);
  const doc = await Model.findOne({ _id: id, userId });
  if (!doc) throw new OwnershipError(`${label} not found`, 404);
  return doc;
};

// For optional links that are never populated (e.g. a session's goal): returns the id when it
// is the caller's document, otherwise undefined so nothing foreign is stored. Missing and foreign
// ids are treated alike (no existence oracle), and stale links to deleted documents are cleared
// instead of blocking the edit. Malformed ids still throw 400.
export const ownedIdOrNone = async (Model, value, userId, label) => {
  if (isEmptyReference(value)) return undefined;
  const id = toObjectIdString(value);
  if (!id) throw new OwnershipError(`Invalid ${label} id`, 400);
  const doc = await Model.exists({ _id: id, userId });
  return doc ? doc._id : undefined;
};

// Validates a list of references; all must belong to the caller. Returns unique ObjectIds.
export const assertOwnedIds = async (Model, values, userId, label) => {
  if (!Array.isArray(values)) throw new OwnershipError(`Invalid ${label} list`, 400);
  const ids = [];
  for (const value of values) {
    const id = toObjectIdString(value);
    if (!id) throw new OwnershipError(`Invalid ${label} id`, 400);
    if (!ids.includes(id)) ids.push(id);
  }
  if (ids.length === 0) return [];
  const owned = await Model.countDocuments({ _id: { $in: ids }, userId });
  if (owned !== ids.length) throw new OwnershipError(`One or more ${label}s not found`, 404);
  return ids.map((id) => new mongoose.Types.ObjectId(id));
};

// Sends the 400/404 for a OwnershipError; returns false for any other error.
export const sendOwnershipError = (res, error) => {
  if (!(error instanceof OwnershipError)) return false;
  res.status(error.status).json({ message: error.message });
  return true;
};
