// Differences between the phones' notification systems. No imports, so this can
// be unit-tested with node --test.

// iOS keeps at most 64 waiting notifications and silently drops the rest. The
// daily reminders use up to 12 of them.
export const IOS_EVENT_LIMIT = 50;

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
    addListener: (event, listener) => plugin.addListener(event, listener),
    checkExactNotificationSetting: async () => ({ exact_alarm: 'granted' }),
    createChannel: async () => {},
  };
};
