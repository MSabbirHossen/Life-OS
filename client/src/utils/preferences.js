// Settings that follow the account to every device. Notifications, the privacy
// blur and the calendar view stay with the device. Storage and network are
// passed in, so this can be tested with node --test.
export const PREFERENCE_CHANGED = 'lifeos-preference-changed'; // Chosen on this device.
export const PREFERENCES_APPLIED = 'lifeos-preferences-applied'; // Storage may hold new ones.
const SYNC_KEY = 'lifeos_preferences_sync';

const readJson = (storage, key) => {
  try {
    const value = JSON.parse(storage.getItem(key));
    return value && typeof value === 'object' ? value : null;
  } catch {
    return null;
  }
};

const word = (key, standard) => ({
  read: (storage) => storage.getItem(key),
  write: (storage, value) => storage.setItem(key, value),
  // Nobody chose this one, so it says nothing about what the account should have.
  isStandard: (value) => !value || value === standard,
});

const PREFERENCES = {
  theme: word('lifeos_theme', 'system'),
  language: word('lifeos_language', 'en'),
  units: word('lifeos_fitness_unit_system', 'metric'),
  macros: {
    read: (storage) => readJson(storage, 'lifeos_macro_settings'),
    write: (storage, value) => storage.setItem('lifeos_macro_settings', JSON.stringify(value)),
    isStandard: (value) => !value,
  },
  // Where and how prayer times are worked out; which ones notify is up to the device.
  prayer: {
    read: (storage) => {
      const saved = readJson(storage, 'lifeos_prayer');
      return saved && { city: saved.city || '', method: saved.method || '', asr: saved.asr || '' };
    },
    write: (storage, value) =>
      storage.setItem('lifeos_prayer', JSON.stringify({ ...readJson(storage, 'lifeos_prayer'), ...value })),
    isStandard: (value) => !value?.city,
  },
};

// The same whatever order the fields are in.
const flat = (value) =>
  JSON.stringify(value, (_, v) =>
    v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b))) : v);

export const notePreference = (name) => window.dispatchEvent(new CustomEvent(PREFERENCE_CHANGED, { detail: name }));

// Whose settings these are, which of them the server does not have yet, and which
// were left here by someone who used this device before: those are not sent.
const names = (list) => (Array.isArray(list) ? list.filter((name) => PREFERENCES[name]) : []);
const loadState = (storage, user) => {
  const saved = readJson(storage, SYNC_KEY);
  if (!saved?.user || saved.user === user) return { user, pending: names(saved?.pending), foreign: names(saved?.foreign) };
  return { user, pending: [], foreign: Object.keys(PREFERENCES) };
};
const saveState = (storage, state) => storage.setItem(SYNC_KEY, JSON.stringify(state));

export const markPreference = (storage, user, name) => {
  if (!PREFERENCES[name]) return;
  const state = loadState(storage, user);
  saveState(storage, {
    user,
    pending: [...new Set([...state.pending, name])],
    foreign: state.foreign.filter((n) => n !== name),
  });
};

let queue = Promise.resolve();

/**
 * Sends what was chosen here and takes over the rest from the account. Resolves
 * to the names of the settings that changed on this device.
 */
export const syncPreferences = (options) => {
  const result = queue.then(() => sync(options));
  queue = result.catch(() => {});
  return result;
};
const sync = async ({ storage, user, api }) => {
  const { data } = await api.get('/sync/preferences');
  const account = data || {};
  const { pending, foreign } = loadState(storage, user);

  const applied = [];
  const changes = {};
  for (const [name, preference] of Object.entries(PREFERENCES)) {
    const local = preference.read(storage);
    const isNew = account[name] === undefined && !foreign.includes(name) && !preference.isStandard(local);
    if (local && (pending.includes(name) || isNew)) {
      changes[name] = local;
    } else if (account[name] !== undefined && flat(account[name]) !== flat(local)) {
      preference.write(storage, account[name]);
      applied.push(name);
    }
  }
  saveState(storage, {
    user,
    pending: [...new Set([...pending, ...Object.keys(changes)])],
    foreign: foreign.filter((name) => account[name] === undefined && !(name in changes)),
  });

  if (Object.keys(changes).length) {
    await api.patch('/sync/preferences', changes);
    // One that was changed again meanwhile still has to be sent.
    const isSent = (name) => name in changes && flat(PREFERENCES[name].read(storage)) === flat(changes[name]);
    const state = loadState(storage, user);
    saveState(storage, { ...state, pending: state.pending.filter((name) => !isSent(name)) });
  }
  return applied;
};
