// Test-only helpers: replace Google's network boundary (public certificate download and
// tokeninfo lookup) with local fixtures. The real google-auth-library verification
// (signature, issuer, audience, iat/exp) still runs against these tokens.
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { googleClient } from '../utils/googleIdentity.js';

export const TEST_GOOGLE_CLIENT_ID = 'lifeos-test-client.apps.googleusercontent.com';
const TEST_KID = 'lifeos-test-key';

const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const publicPem = publicKey.export({ type: 'spki', format: 'pem' });

export const generateUntrustedKey = () =>
  crypto.generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey;

export const installGoogleTestKeys = () => {
  process.env.GOOGLE_CLIENT_ID = TEST_GOOGLE_CLIENT_ID;
  googleClient.getFederatedSignonCertsAsync = async () => ({
    certs: { [TEST_KID]: publicPem },
    format: 'PEM',
  });
};

// Signs a Google-style ID token. Claims override the valid defaults.
export const signGoogleIdToken = (claims = {}, { key = privateKey, kid = TEST_KID } = {}) => {
  const now = Math.floor(Date.now() / 1000);
  const payload = {
    iss: 'https://accounts.google.com',
    aud: TEST_GOOGLE_CLIENT_ID,
    iat: now,
    exp: now + 3600,
    email_verified: true,
    ...claims,
  };
  return jwt.sign(payload, key, { algorithm: 'RS256', keyid: kid });
};

// Stubs the access-token path: tokeninfo answers with `tokenInfo`, userinfo with `profile`.
export const installAccessTokenStub = ({ tokenInfo, profile }) => {
  googleClient.getTokenInfo = async () => {
    if (!tokenInfo) throw new Error('invalid_token');
    return tokenInfo;
  };
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    if (String(url).startsWith('https://www.googleapis.com/oauth2/v3/userinfo')) {
      return { ok: Boolean(profile), status: profile ? 200 : 401, json: async () => profile };
    }
    return originalFetch(url, options);
  };
  return () => {
    globalThis.fetch = originalFetch;
  };
};
