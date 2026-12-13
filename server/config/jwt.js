// Single source of the JWT signing secret. There is deliberately no fallback:
// signing and verification fail closed when JWT_SECRET is missing or unsafe.

// Values published in this repository (the former hard-coded fallback and the .env.example
// placeholder) must never be accepted as a real secret.
const PUBLICLY_KNOWN_SECRETS = new Set([
  'super_secret_jwt_key_change_in_production_lifeos_2026',
  'your_jwt_secret_key_minimum_32_characters',
]);

export const JWT_ALGORITHM = 'HS256';

export class AuthConfigError extends Error {
  constructor(reason) {
    super('Authentication is not configured on the server');
    this.name = 'AuthConfigError';
    this.reason = reason;
  }
}

export const getJwtSecret = () => {
  const secret = process.env.JWT_SECRET;
  if (typeof secret !== 'string' || !secret.trim()) {
    throw new AuthConfigError('JWT_SECRET is not set');
  }
  if (PUBLICLY_KNOWN_SECRETS.has(secret)) {
    throw new AuthConfigError('JWT_SECRET uses a publicly known value from this repository');
  }
  return secret;
};

// Returns null when the secret is usable, otherwise the reason it is not (never the secret itself).
export const getJwtSecretProblem = () => {
  try {
    getJwtSecret();
    return null;
  } catch (err) {
    return err.reason || err.message;
  }
};
