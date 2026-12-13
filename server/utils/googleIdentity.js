import { OAuth2Client } from 'google-auth-library';

// Only Google's own ID-token issuers. The library default also accepts its universe domain.
const GOOGLE_ISSUERS = ['accounts.google.com', 'https://accounts.google.com'];
const USERINFO_URL = 'https://www.googleapis.com/oauth2/v3/userinfo';

// Exported so tests can replace the network boundary (certificate and tokeninfo fetches);
// the signature, issuer, audience and expiry checks always run for real.
export const googleClient = new OAuth2Client({ issuers: GOOGLE_ISSUERS });

export class GoogleAuthError extends Error {
  constructor(message, status = 401) {
    super(message);
    this.name = 'GoogleAuthError';
    this.status = status;
  }
}

// GOOGLE_CLIENT_ID may hold several comma-separated OAuth client IDs (e.g. web, Android, iOS).
export const getGoogleClientIds = () =>
  (process.env.GOOGLE_CLIENT_ID || '')
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean);

const isTrue = (value) => value === true || value === 'true';

const toIdentity = (claims) => ({
  sub: typeof claims.sub === 'string' ? claims.sub : '',
  email: typeof claims.email === 'string' ? claims.email.trim().toLowerCase() : '',
  emailVerified: isTrue(claims.email_verified),
  name: typeof claims.name === 'string' ? claims.name : '',
  givenName: typeof claims.given_name === 'string' ? claims.given_name : '',
  familyName: typeof claims.family_name === 'string' ? claims.family_name : '',
  picture: typeof claims.picture === 'string' ? claims.picture : '',
});

// ID token (GSI credential): verifies signature, issuer, audience, iat and exp.
const verifyIdToken = async (idToken, clientIds) => {
  try {
    const ticket = await googleClient.verifyIdToken({ idToken, audience: clientIds });
    return toIdentity(ticket.getPayload() || {});
  } catch {
    // The library's messages embed the token, so they are not logged.
    throw new GoogleAuthError('Invalid Google credential');
  }
};

// OAuth2 access token (GIS token client): the token must have been issued to one of our
// client IDs, otherwise a token obtained by any other Google app could be replayed here.
const verifyAccessToken = async (accessToken, clientIds) => {
  let info;
  try {
    info = await googleClient.getTokenInfo(accessToken);
  } catch {
    throw new GoogleAuthError('Invalid Google access token');
  }

  const issuedToUs = clientIds.includes(info.aud) || clientIds.includes(info.azp);
  if (!issuedToUs) {
    throw new GoogleAuthError('Google access token was not issued for this application');
  }
  if (!info.expiry_date || info.expiry_date <= Date.now()) {
    throw new GoogleAuthError('Google access token has expired');
  }
  if (!info.sub) {
    throw new GoogleAuthError('Google access token has no subject');
  }

  let profile;
  try {
    const response = await fetch(USERINFO_URL, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!response.ok) throw new Error(`status ${response.status}`);
    profile = await response.json();
  } catch {
    throw new GoogleAuthError('Unable to read Google profile');
  }

  if (profile.sub !== info.sub) {
    throw new GoogleAuthError('Google profile does not match the access token');
  }
  return toIdentity(profile);
};

// Resolves a verified Google identity or throws GoogleAuthError. Never trusts client-supplied
// emails or unverified token payloads.
export const verifyGoogleIdentity = async ({ credential, accessToken } = {}) => {
  const clientIds = getGoogleClientIds();
  if (clientIds.length === 0) {
    throw new GoogleAuthError('Google sign-in is not configured on the server', 503);
  }

  let identity;
  if (typeof credential === 'string' && credential) {
    identity = await verifyIdToken(credential, clientIds);
  } else if (typeof accessToken === 'string' && accessToken) {
    identity = await verifyAccessToken(accessToken, clientIds);
  } else {
    throw new GoogleAuthError('A Google credential or access token is required', 400);
  }

  if (!identity.sub || !identity.email) {
    throw new GoogleAuthError('Google identity is missing its subject or email');
  }
  if (!identity.emailVerified) {
    throw new GoogleAuthError('Google account email is not verified', 403);
  }
  return identity;
};
