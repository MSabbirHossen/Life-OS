// Works out from the account's revision whether another device changed something.
// No browser imports, so it can be tested with node --test.
export const ACCOUNT_CHANGED = 'lifeos-account-changed';

const MINUTE = 60000;
export const ACTIVE_DELAY = 3000;
export const IDLE_DELAY = 10000;

// How long to wait before asking the server again: longer when nobody has
// touched this device for a while, and longer after each failure.
export const nextDelay = ({ idleFor = 0, failures = 0, missing = false }) => {
  // The server is older than the app and has no sync yet.
  if (missing) return 5 * MINUTE;
  if (failures) return Math.min(MINUTE, ACTIVE_DELAY * 2 ** failures);
  return idleFor > 5 * MINUTE ? IDLE_DELAY : ACTIVE_DELAY;
};

export const createSyncState = () => {
  let known = null;
  let pending = 0;
  // Revisions this device made. Its own changes are on screen already.
  const own = new Set();
  const settle = () => {
    while (known !== null && own.delete(known + 1)) known += 1;
  };

  return {
    reset() {
      known = null;
      own.clear();
    },
    started() {
      pending += 1;
    },
    finished(revision) {
      pending = Math.max(0, pending - 1);
      if (Number.isInteger(revision) && revision > 0) {
        own.add(revision);
        settle();
      }
    },
    // The server's revision. True when another device changed something.
    seen(revision) {
      // A change of our own is on its way, so whose this is can't be told yet: ask again.
      if (pending || !Number.isInteger(revision)) return false;
      const changed = known !== null && revision > known;
      // An answer from before our own last change is out of date.
      if (known === null || changed) known = revision;
      own.forEach((r) => r <= known && own.delete(r));
      settle();
      return changed;
    },
  };
};

export const syncState = createSyncState();
