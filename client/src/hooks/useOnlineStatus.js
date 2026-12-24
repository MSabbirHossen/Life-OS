import { useEffect, useState } from 'react';
import { Network } from '@capacitor/network';
import { isNativeApp } from '../utils/platform';

// Connection state: from the Network plugin in the Android app (reliable in a
// WebView), from the browser's online/offline events elsewhere.
export const useOnlineStatus = () => {
  const [online, setOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine !== false
  );

  useEffect(() => {
    if (isNativeApp) {
      let handle;
      let cancelled = false;
      Network.getStatus()
        .then((status) => !cancelled && setOnline(status.connected))
        .catch(() => {});
      Network.addListener('networkStatusChange', (status) => setOnline(status.connected))
        .then((h) => {
          handle = h;
          if (cancelled) h.remove();
        })
        .catch(() => {});
      return () => {
        cancelled = true;
        handle?.remove();
      };
    }

    const update = () => setOnline(navigator.onLine !== false);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);

  return online;
};
