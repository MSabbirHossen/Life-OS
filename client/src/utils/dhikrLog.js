// Sends each day's dhikr to the account. A day waits on this device until the
// server has it, so nothing said offline is lost.
const waitingKey = (userId) => `lifeos_adhkar_unsent:${userId}`;

export const loadWaiting = (storage, userId) => {
  try {
    const saved = JSON.parse(storage.getItem(waitingKey(userId)));
    return saved && typeof saved === 'object' ? saved : {};
  } catch {
    return {};
  }
};

const save = (storage, userId, waiting) => storage.setItem(waitingKey(userId), JSON.stringify(waiting));

export const queueDay = (storage, userId, { date, device, said }) =>
  save(storage, userId, { ...loadWaiting(storage, userId), [`${date} ${device}`]: { date, device, said } });

let sending = Promise.resolve();

/** Sends what is waiting, one send at a time so an older total never lands last. */
export const sendDays = (storage, userId, api) => {
  const run = async () => {
    for (const [key, day] of Object.entries(loadWaiting(storage, userId))) {
      try {
        await api.post('/islamic/adhkar/counts', day);
      } catch (error) {
        // The server will never take this one; keep the others going.
        if (error?.response?.status !== 400) throw error;
      }
      const waiting = loadWaiting(storage, userId);
      // More may have been counted while this was on its way.
      if (JSON.stringify(waiting[key]) === JSON.stringify(day)) {
        delete waiting[key];
        save(storage, userId, waiting);
      }
    }
  };
  sending = sending.catch(() => {}).then(run);
  return sending;
};

const sum = (dhikrs) => Object.values(dhikrs || {}).reduce((a, b) => a + b, 0);
/** How many times anything was said on a day. */
export const totalOf = (said) => Object.values(said).reduce((all, dhikrs) => all + sum(dhikrs), 0);

/** The first and last day of a month, `back` months before the one `now` is in. */
export const monthRange = (now, back) => {
  const first = new Date(now.getFullYear(), now.getMonth() - back, 1);
  const last = new Date(first.getFullYear(), first.getMonth() + 1, 0);
  const text = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return { from: text(first), to: text(last) };
};
