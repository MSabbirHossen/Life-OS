import api from './api';
import { takeReads } from './nativeVerses';
import { notifyStreakUpdate } from './streakEvents';
import { VERSE_LOG_CHANGED, addRead, receiveReads, removeFromServer, removeRead, sendReads } from './verseLog';

const changed = () => window.dispatchEvent(new Event(VERSE_LOG_CHANGED));

// Puts what was marked on notifications in the log, and what is not on the
// server yet there, when signed in. With `receive`, also takes over what was
// marked on the account's other devices.
export const syncReads = async ({ user, language, t, receive = false }) => {
  try {
    const reads = await takeReads();
    for (const { item, at } of reads) await addRead(localStorage, { item, at, user });
    if (reads.length) changed();
    if (user && (await sendReads({ storage: localStorage, user, api, language, t }))) {
      changed();
      notifyStreakUpdate();
    }
    if (user && receive && (await receiveReads({ storage: localStorage, user, api }))) changed();
  } catch (err) {
    // Offline: they are sent next time.
    console.error('[Verse log]:', err?.code, err?.message);
  }
};

export const markRead = async (item, options) => {
  await addRead(localStorage, { item, at: Date.now(), user: options.user });
  changed();
  syncReads(options);
};

export const unmarkRead = async (entry) => {
  if (entry.id) {
    await removeFromServer(entry, api).catch((err) => {
      // Already deleted on the Salah & Quran page.
      if (err?.response?.status !== 404) throw err;
    });
  }
  removeRead(localStorage, entry);
  changed();
  if (entry.id) notifyStreakUpdate();
};
