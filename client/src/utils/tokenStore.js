// Platform-independent auth token store.
//
// Web builds keep the token in localStorage, as before. Native (Capacitor)
// builds keep it only in secure storage (Android Keystore-backed) and hold a
// copy in memory so request interceptors can read it synchronously. Call
// init() once, before the app renders, so the in-memory copy is loaded.
//
// Storage backends are injected so the logic can be tested without a device.

export const TOKEN_KEY = 'lifeos_token';
export const USER_KEY = 'lifeos_user';

export const createTokenStore = ({ isNative, webStorage, secureStorage, logger = console }) => {
  if (isNative && !secureStorage) {
    throw new Error('A secure storage backend is required on native platforms');
  }

  let token = null;
  let initialized = !isNative;

  const readSecure = async () => {
    try {
      const { value } = await secureStorage.get({ key: TOKEN_KEY });
      return value || null;
    } catch {
      // The plugin rejects when the key does not exist, and also when the
      // stored ciphertext cannot be decrypted (for example after a restore to
      // a new device). Both mean there is no usable session.
      return null;
    }
  };

  const removeSecure = async () => {
    try {
      await secureStorage.remove({ key: TOKEN_KEY });
    } catch {
      // Nothing stored: already removed.
    }
  };

  return {
    async init() {
      if (!isNative || initialized) {
        initialized = true;
        return;
      }

      // One-time migration: a token written to localStorage by an earlier
      // native build moves into secure storage and is removed from plain storage.
      const legacy = webStorage?.getItem(TOKEN_KEY) || null;
      if (legacy) {
        try {
          await secureStorage.set({ key: TOKEN_KEY, value: legacy });
          webStorage.removeItem(TOKEN_KEY);
          token = legacy;
        } catch (err) {
          logger.error('[Life OS] Could not move the session into secure storage', err?.message);
          webStorage.removeItem(TOKEN_KEY);
          token = null;
        }
      } else {
        token = await readSecure();
        if (!token) {
          await removeSecure();
        }
      }

      // A cached profile without a token is not a session.
      if (!token) {
        webStorage?.removeItem(USER_KEY);
      }
      initialized = true;
    },

    isInitialized() {
      return initialized;
    },

    getToken() {
      if (!isNative) {
        return webStorage?.getItem(TOKEN_KEY) || null;
      }
      return token;
    },

    hasToken() {
      return Boolean(this.getToken());
    },

    async setToken(value) {
      if (!value) {
        return this.clearToken();
      }
      if (!isNative) {
        webStorage.setItem(TOKEN_KEY, value);
        return;
      }
      token = value;
      try {
        await secureStorage.set({ key: TOKEN_KEY, value });
      } catch (err) {
        // The session still works until the app is closed; it just will not persist.
        logger.error('[Life OS] Could not save the session to secure storage', err?.message);
      }
    },

    async clearToken() {
      if (!isNative) {
        webStorage?.removeItem(TOKEN_KEY);
        return;
      }
      token = null;
      await removeSecure();
    },
  };
};
