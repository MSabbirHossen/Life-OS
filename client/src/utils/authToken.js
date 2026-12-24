import { Capacitor } from '@capacitor/core';
import { SecureStoragePlugin } from 'capacitor-secure-storage-plugin';
import { createTokenStore } from './tokenStore';

// The app's single token store. On Android the token lives in Keystore-backed
// secure storage; in the browser it stays in localStorage.
const tokenStore = createTokenStore({
  isNative: Capacitor.isNativePlatform(),
  webStorage: typeof window !== 'undefined' ? window.localStorage : undefined,
  secureStorage: SecureStoragePlugin,
});

export default tokenStore;
