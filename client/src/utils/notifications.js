import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { IOS_EVENT_LIMIT, notificationsFor } from './phoneNotifications';

const platform = Capacitor.getPlatform();

// Use this instead of LocalNotifications: it also works on iOS.
export const phoneNotifications = notificationsFor(LocalNotifications, platform);

// How many calendar reminders to schedule at once (undefined: the default).
export const eventLimit = platform === 'ios' ? IOS_EVENT_LIMIT : undefined;
