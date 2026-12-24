import { Capacitor } from '@capacitor/core';

// True only inside the Android and iOS apps. Use this before calling native plugins.
export const isNativeApp = Capacitor.isNativePlatform();
export const isIosApp = Capacitor.getPlatform() === 'ios';

const PREVIEW_KEY = 'lifeos_native_preview';

// Development only: open the dev server with ?native-preview to see the
// app layout (tab bar, safe areas) in a desktop browser. Native plugins
// are not called in preview. Production web builds strip this branch.
const isNativePreview = () => {
  if (!import.meta.env.DEV || typeof window === 'undefined') return false;
  if (new URLSearchParams(window.location.search).has('native-preview')) {
    sessionStorage.setItem(PREVIEW_KEY, '1');
  }
  return sessionStorage.getItem(PREVIEW_KEY) === '1';
};

// True when the app should use its phone app layout.
export const hasNativeLayout = isNativeApp || isNativePreview();
