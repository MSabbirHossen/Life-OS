// Differences between the phones' notification systems. No imports, so this can
// be unit-tested with node --test.

// iOS keeps at most 64 waiting notifications and silently drops the rest. The
// daily reminders use up to 12 of them.
export const IOS_EVENT_LIMIT = 50;
// With prayer notifications on, six days of them (30) take room from the events.
export const IOS_EVENT_LIMIT_WITH_PRAYERS = 22;
export const IOS_PRAYER_DAYS = 6;
// Verses and hadith take their room from the events, and from one day of prayers
// (5) when those are on.
export const IOS_VERSE_LIMIT = 12;

// How much to schedule at once (undefined: the default).
export const eventLimitFor = (platform, prayersOn, versesOn) => {
  if (platform !== 'ios') return undefined;
  if (!versesOn) return prayersOn ? IOS_EVENT_LIMIT_WITH_PRAYERS : IOS_EVENT_LIMIT;
  return prayersOn ? IOS_EVENT_LIMIT_WITH_PRAYERS + 5 - IOS_VERSE_LIMIT : IOS_EVENT_LIMIT - IOS_VERSE_LIMIT;
};
export const prayerDaysFor = (platform, versesOn) => {
  if (platform !== 'ios') return undefined;
  return versesOn ? IOS_PRAYER_DAYS - 1 : IOS_PRAYER_DAYS;
};
// A browser only shows them while Life OS is open, so it needs just a few.
export const verseLimitFor = (platform) => (platform === 'android' ? undefined : IOS_VERSE_LIMIT);

/**
 * The plugin methods the reminders use, safe on both platforms. iOS has no
 * notification channels or exact-alarm permission, and the plugin rejects those
 * calls there; iOS always delivers on time.
 */
export const notificationsFor = (plugin, platform) => {
  if (platform !== 'ios') return plugin;
  return {
    checkPermissions: () => plugin.checkPermissions(),
    requestPermissions: () => plugin.requestPermissions(),
    getPending: () => plugin.getPending(),
    cancel: (options) => plugin.cancel(options),
    schedule: (options) => plugin.schedule(options),
    registerActionTypes: (options) => plugin.registerActionTypes?.(options),
    addListener: (event, listener) => plugin.addListener(event, listener),
    checkExactNotificationSetting: async () => ({ exact_alarm: 'granted' }),
    createChannel: async () => {},
  };
};
