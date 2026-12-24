import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { notificationsFor } from './phoneNotifications';

export const platform = Capacitor.getPlatform();

// Use this instead of LocalNotifications: it also works on iOS.
export const phoneNotifications = notificationsFor(LocalNotifications, platform);
