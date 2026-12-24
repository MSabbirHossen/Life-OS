import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { notificationsFor } from './phoneNotifications';
import { isNativeApp } from './platform';
import { createWebNotifications, supportsWebNotifications } from './webNotifications';

export const platform = Capacitor.getPlatform();

// False in phone browsers: they cannot show notifications from a page.
export const canNotify = isNativeApp || supportsWebNotifications(window);

// Use this instead of LocalNotifications: it also works on iOS and, when
// `canNotify`, in the browser.
export const deviceNotifications =
  !isNativeApp && canNotify ? createWebNotifications(window) : notificationsFor(LocalNotifications, platform);
