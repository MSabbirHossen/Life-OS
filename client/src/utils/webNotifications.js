// Notifications in a desktop browser, with the same methods as the phones'
// plugin. A browser cannot schedule them, so they are kept here and shown while
// Life OS is open in a tab. Everything is passed in, so this can be tested with
// node --test.

const CHECK_EVERY = 10000;
// After the computer slept, "It's time for…" is no longer true.
const TOO_LATE = 10 * 60000;

// Phone browsers either have no Notification or refuse to create one.
export const supportsWebNotifications = (win) =>
  Boolean(win?.Notification && win.isSecureContext && !/Android|iPhone|iPad/i.test(win.navigator?.userAgent || ''));

const nextTime = ({ at, on }, now) => {
  if (at) return at.getTime();
  const next = new Date(now);
  next.setHours(on.hour, on.minute, 0, 0);
  if (next.getTime() <= now) next.setDate(next.getDate() + 1);
  return next.getTime();
};

export const createWebNotifications = (win, clock = Date) => {
  const { Notification } = win;
  const waiting = new Map();
  const listeners = new Set();
  let timer = null;

  const show = (n, due) => {
    // Life OS open in two tabs: the same tag shows it once.
    const shown = new Notification(n.title, { body: n.body, tag: `lifeos-${due}-${n.title}` });
    shown.onclick = () => {
      win.focus();
      shown.close();
      listeners.forEach((listener) => listener({ notification: n }));
    };
  };

  const showDue = () => {
    const now = clock.now();
    for (const [id, { n, due }] of [...waiting]) {
      if (due > now) continue;
      if (n.schedule.on) waiting.set(id, { n, due: nextTime(n.schedule, now) });
      else waiting.delete(id);
      if (now - due < TOO_LATE && Notification.permission === 'granted') show(n, due);
    }
  };

  const permissions = () => ({ display: Notification.permission === 'default' ? 'prompt' : Notification.permission });

  return {
    checkPermissions: async () => permissions(),
    requestPermissions: async () => {
      if (Notification.permission === 'default') await Notification.requestPermission();
      return permissions();
    },
    getPending: async () => ({ notifications: [...waiting.values()].map(({ n }) => n) }),
    cancel: async ({ notifications }) => {
      showDue(); // Before a new schedule replaces one that is due right now.
      notifications.forEach(({ id }) => waiting.delete(id));
    },
    schedule: async ({ notifications }) => {
      const now = clock.now();
      notifications.forEach((n) => waiting.set(n.id, { n, due: nextTime(n.schedule, now) }));
      timer ??= win.setInterval(showDue, CHECK_EVERY);
    },
    addListener: async (event, listener) => {
      if (event === 'localNotificationActionPerformed') listeners.add(listener);
      return { remove: () => listeners.delete(listener) };
    },
    checkExactNotificationSetting: async () => ({ exact_alarm: 'granted' }),
    createChannel: async () => {},
  };
};
