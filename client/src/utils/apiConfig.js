// Chooses the API base URL for each runtime. Pure (no imports) so it can be unit-tested with node --test.

// Production API (HTTPS): the Vercel project that deploys from main. Used by native release builds unless overridden.
export const PRODUCTION_API_URL = 'https://life-os-lime-pi.vercel.app/api';

/**
 * @param {object} options
 * @param {boolean} options.isDev     Vite dev server / development build
 * @param {boolean} options.isNative  running inside the Capacitor Android/iOS app
 * @param {object}  options.env       import.meta.env (VITE_API_URL, VITE_NATIVE_API_URL)
 */
export const resolveApiBaseUrl = ({ isDev, isNative, env = {} }) => {
  if (isNative) {
    const override = env.VITE_NATIVE_API_URL;
    if (isDev) {
      // Development on a device: an explicit URL (e.g. the Mac's LAN address) or the dev-server proxy.
      // Never the production API by default.
      return override || '/api';
    }
    // Release builds: the WebView is served from https://localhost, so a relative /api cannot work,
    // and only HTTPS is acceptable for authentication traffic.
    if (override) {
      if (/^https:\/\//i.test(override)) return override;
      console.error('[Life OS] Ignoring non-HTTPS VITE_NATIVE_API_URL in a release build');
    }
    return PRODUCTION_API_URL;
  }

  // Web: the dev server proxies /api to localhost:5000; production uses VITE_API_URL or the
  // same-origin /api rewrite (client/vercel.json).
  if (isDev) return '/api';
  return env.VITE_API_URL || '/api';
};
