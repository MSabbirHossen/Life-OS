# S1 Authentication Hotfix: Deployment Checklist

**Branch:** `hotfix/auth-account-takeover`, from `main` at `7f7cb53`
**Status:** in review as a pull request into `main`. Not deployed.

## What changed

| Area | Before | After |
| --- | --- | --- |
| `POST /api/auth/google` | Issued a session for whatever email arrived in `testUser`, or in an unsigned token it only decoded | Only a Google identity verified by `server/utils/googleIdentity.js` signs in |
| ID tokens | Verified only when `GOOGLE_CLIENT_ID` was set; otherwise fell back to tokeninfo and then to decoding without verification | Signature, issuer (`accounts.google.com`), audience (`GOOGLE_CLIENT_ID`), `iat` and `exp` are always checked |
| Access tokens | Sent to Google's userinfo endpoint with no audience check, so a token issued to *any* Google app was accepted | tokeninfo `aud`/`azp` must be one of our client IDs, and the userinfo `sub` must match the token's |
| `email_verified` | Ignored | Must be true (403 otherwise) |
| Account matching | Google ID **or** email | Google ID first, then verified email. An email already linked to a different Google ID gets 409 |
| First Google sign-in to a password account | Linked, and the old password and sessions kept working, so someone who registered another person's email kept access | Linked, but the old password and all earlier sessions stop working. The owner keeps using Google: the app has no screen to set a new password yet |
| `/api/auth/google` rate limit | None | Same limiter as login/register (25 per 15 min per IP) |
| JWT secret | Fell back to a hard-coded, public string | Required. Missing, the old fallback string, or the `.env.example` placeholder is refused |
| Protected routes with no usable secret | — | 503 (not 401, so clients keep their sessions) |
| Local `node server.js` with no usable secret | Started | Exits with an error |
| Token algorithm | Library default | Pinned to HS256 (same as before, so existing tokens stay valid) |

## Required Vercel environment variables (server project `lifeosserver`)

1. **`JWT_SECRET`**: confirm it is set, and that it is **not** `super_secret_jwt_key_change_in_production_lifeos_2026` or `your_jwt_secret_key_minimum_32_characters`.
   - If it was missing or set to either of those, production sessions could be forged by anyone. Set a new random value of 32 bytes or more before deploying (see the command in `server/.env.example`).
2. **`GOOGLE_CLIENT_ID`**: must be set, and must equal the client's `VITE_GOOGLE_CLIENT_ID`.
   - The old code still let Google sign-in work without it, through the unverified fallbacks. The new code answers **503** until it is set.

None of these settings were checked or changed as part of this work.

## Session impact

| Production `JWT_SECRET` before deploying | Effect on existing sessions |
| --- | --- |
| Set to a private value (kept) | **Stay valid.** Same secret, same HS256 algorithm, and tokens without a session number still count. No one has to sign in again |
| Missing or a public value (replaced) | **All sessions end**, and every user has to sign in again. This is needed, because those tokens could be forged |

Google users whose account email is unverified can no longer sign in. Gmail addresses are always verified.

## Exposure review (owner decision; no data was touched)

The bypass was live, so accounts may already have been taken over. Suggested read-only checks in Atlas:

- Users with `googleId` values that start with `test_google_`, or that don't look like Google's numeric subject IDs.
- Email/password users (`authProvider: 'email'`) that gained a `googleId` unexpectedly, which shows up in `updatedAt`.

The only way to revoke existing sessions is to change `JWT_SECRET`. If you suspect abuse, rotating it signs everyone out.

- Accounts that have both a `googleId` and a `passwordHash`: they were linked before this fix, so the password may belong to whoever registered the email first. The fix only covers accounts linked from now on.

## Deployment steps (each needs explicit approval)

1. Review the branch: `git log --oneline main..hotfix/auth-account-takeover`.
2. Check and set `JWT_SECRET` and `GOOGLE_CLIENT_ID` in the Vercel server project.
3. Push the branch, open a PR into `main`, and merge after review.
4. Let Vercel deploy `main`, or promote a preview deployment.

## Production verification after deploying

Use your **own** account, not someone else's:

1. `GET https://lifeosserver.vercel.app/api/health` responds 200.
2. Email/password login works in the web app, and the dashboard loads data.
3. "Continue with Google" works in the web app (this is the access-token path).
4. A session from before the deploy is still signed in, if `JWT_SECRET` was not changed.
5. `POST /api/auth/google` with body `{"testUser":{"email":"<your own email>"}}` returns **400**, with no token.
6. The Vercel logs show no `[Auth Middleware Config Error]` lines.

## Rollback

- **Code:** redeploy the previous Vercel deployment (Instant Rollback), or revert the merge commit on `main`. Neither rewrites history.
- Rolling back **reopens S1**. Use it only for an outage, and redeploy the fix as soon as possible.
- A changed `JWT_SECRET` should not be rolled back to a public value.

## Tests run locally

| Test | Result |
| --- | --- |
| `npm run test:auth-security` (new, 22 checks) | 22 passed. Of the first 18, 14 failed against the unfixed code |
| `testGoogleAndEmailAuth`, `testStreakAndAuth`, `testAllRequirements` (`npm run test:features`), `testDb`, `testM4` | Passed |
| `testAllFeatures`, `testM2`, `testM6M7`, `testHealth`, `testNewModules` (HTTP, against a local server with an in-memory DB) | Passed |
| `testM3`, `testM5` | Failed on a finance-summary assertion and a nutrition-calculation assertion. **The same failures happen on `main`**, so they are not caused by this fix |
| Client `npm run lint` / `npm run build` | 0 errors and 106 warnings (same as the baseline) / passed |

## Out of scope (known, not fixed here)

- `PUT /api/auth/profile` changes the email or password without asking for the current password.
- `config/db.js` creates a demo account (`demo@lifeos.app` / `password123`) on every connection, **including production Atlas**.
- `/api/health` reveals database metadata, and the auth middleware returns raw database error text on 503.
- Tokens last 3650 days and cannot be revoked one by one.
