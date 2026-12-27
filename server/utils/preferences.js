// The settings that follow the account to every device. What belongs to one
// device (notifications, privacy blur, calendar view) is not here.
const isObject = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
const text = (v, max = 40) => (typeof v === 'string' && v.length <= max ? v : undefined);
const number = (v) => (Number.isFinite(v) ? v : undefined);
const oneOf = (...values) => (v) => (values.includes(v) ? v : undefined);

// Keeps the listed fields that are readable, and nothing else.
const fields = (shape) => (v) => {
  if (!isObject(v)) return undefined;
  const entries = Object.entries(shape)
    .map(([key, read]) => [key, read(v[key])])
    .filter(([, value]) => value !== undefined);
  return entries.length ? Object.fromEntries(entries) : undefined;
};
const amount = (v) => (v === '' ? '' : number(v));

const READERS = {
  theme: oneOf('light', 'dark', 'system'),
  language: oneOf('en', 'bn', 'ar'),
  units: oneOf('metric', 'imperial'),
  prayer: fields({ city: text, method: text, asr: text }),
  macros: fields({
    presetId: text,
    customSplits: fields({ proteinPercent: number, carbsPercent: number, fatPercent: number }),
    bodyProfile: fields({
      gender: text, weightKg: amount, heightCm: amount, age: amount, activityLevel: text, goal: text,
    }),
  }),
};

export const readPreferences = (body) => {
  if (!isObject(body)) return {};
  return Object.fromEntries(
    Object.entries(READERS)
      .map(([name, read]) => [name, read(body[name])])
      .filter(([, value]) => value !== undefined)
  );
};
