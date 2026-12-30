// What the app knows about someone's body, once for every page: the calorie
// calculator, the workout planner, the measurements and the settings.
// Weight and height are the newest measurement; the rest is on the account.
import { BodyMetric } from '../models/BodyMetric.js';
import { User } from '../models/User.js';
import { WorkoutPlan } from '../models/WorkoutPlan.js';

const LIMITS = { age: [1, 120], heightCm: [50, 260], weightKg: [20, 400], targetWeightKg: [20, 400] };
const UNSET_TARGET = 70; // what every account had before a target could be left empty

const newest = (userId, field) =>
  BodyMetric.findOne({ userId, [field]: { $gt: 0 } }).sort({ date: -1 }).select(field).lean();

/** { sex, age, heightCm, weightKg, targetWeightKg }, with null for what is not known. */
export const readBody = async (userId) => {
  const [user, plan, weight, height] = await Promise.all([
    User.findById(userId).select('body weightGoal preferences').lean(),
    WorkoutPlan.findOne({ userId, active: true }).sort({ createdAt: -1 }).select('profile').lean(),
    newest(userId, 'weightKg'),
    newest(userId, 'heightCm'),
  ]);
  const own = user?.body ?? {};
  const planned = plan?.profile ?? {};
  // From before this was kept in one place. The sex there was only chosen when an age was.
  const old = user?.preferences?.macros?.bodyProfile ?? {};
  const oldTarget = planned.targetWeightKg ?? (user?.weightGoal !== UNSET_TARGET ? user?.weightGoal : null);
  return {
    sex: own.sex || planned.sex || (old.age && old.gender) || null,
    age: own.age || planned.age || old.age || null,
    heightCm: height?.heightCm || planned.heightCm || old.heightCm || null,
    weightKg: weight?.weightKg || planned.weightKg || old.weightKg || null,
    targetWeightKg: (own.targetWeightKg === undefined ? oldTarget : own.targetWeightKg) || null,
  };
};

/** Checks what was sent. Gives { change } with the known fields, or { error }. */
export const readBodyChange = (given) => {
  const change = {};
  for (const [field, [low, high]] of Object.entries(LIMITS)) {
    const value = given?.[field];
    if (value === undefined) continue;
    if (field === 'targetWeightKg' && (value === null || value === '')) {
      change[field] = null;
      continue;
    }
    const n = Number(value);
    if (value === null || value === '' || !(n >= low && n <= high)) return { error: 'Check the body details' };
    change[field] = n;
  }
  if (given?.sex !== undefined) {
    if (!['male', 'female'].includes(given.sex)) return { error: 'Check the body details' };
    change.sex = given.sex;
  }
  return { change };
};

/** Saves the fields in `change`. A new weight or height is a measurement of `date`. */
export const saveBody = async (userId, change, date) => {
  const before = await readBody(userId);
  const own = {};
  for (const field of ['sex', 'age', 'targetWeightKg']) if (change[field] !== undefined) own[`body.${field}`] = change[field];
  if (change.targetWeightKg) own.weightGoal = change.targetWeightKg; // Phone apps that are not updated yet read this one.
  const measured = {};
  for (const field of ['weightKg', 'heightCm']) if (change[field] && change[field] !== before[field]) measured[field] = change[field];
  if (Object.keys(own).length) await User.updateOne({ _id: userId }, { $set: own });
  // Other measurements of that day stay.
  if (Object.keys(measured).length) await BodyMetric.updateOne({ userId, date }, { $set: measured }, { upsert: true });
};

/** The answers of a workout plan, with the body as it is now. */
export const withBody = (profile, body) => {
  const inRange = (value, low, high) => value >= low && value <= high;
  const next = {
    ...profile,
    sex: body.sex || profile.sex,
    age: inRange(body.age, 16, 100) ? body.age : profile.age,
    heightCm: inRange(body.heightCm, 120, 230) ? body.heightCm : profile.heightCm,
    weightKg: inRange(body.weightKg, 30, 300) ? body.weightKg : profile.weightKg,
  };
  // A target that points the other way belongs to another goal.
  const target = body.targetWeightKg;
  const fits = { lose_fat: target < next.weightKg, build_muscle: target > next.weightKg }[profile.goal];
  if (fits === undefined || target === profile.targetWeightKg) return next;
  if (target === null) return { ...next, targetWeightKg: null };
  return fits && inRange(target, 30, 300) ? { ...next, targetWeightKg: target } : next;
};
