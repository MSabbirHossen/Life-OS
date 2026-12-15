# Android beta: execution status (target 2026-12-31)

**Goal:** by 2026-12-31 (Asia/Riyadh), have an installable Life OS Android beta running on the owner's Redmi Note 11 Pro.

**Last updated:** 2026-12-15 11:55 (Asia/Riyadh)

**Statuses:**
- NOT STARTED.
- IN PROGRESS.
- BLOCKED (the owner action needed is named).
- COMPLETE (done and committed locally).
- VERIFIED (checked in the target environment).

Nothing has been pushed, merged or deployed by Claude. Every branch below is local unless marked otherwise.

## Summary

| Priority | Area | Status |
|---|---|---|
| P0 | Security fixes | Code COMPLETE on local branches; **production deploy BLOCKED on owner approval** |
| P1 | Android toolchain, Capacitor, first APK | Capacitor and secure storage COMPLETE; **APK BLOCKED on toolchain install and app ID** |
| P2 | Mobile auth and core modules | Token storage COMPLETE; UI work NOT STARTED |
| P3 | QA and release | NOT STARTED |

## P0: Security

| Item | Branch (local head) | Status | Evidence | Owner action |
|---|---|---|---|---|
| S1 authentication hotfix | `hotfix/auth-account-takeover` (`99c1f73`, pushed by owner) | COMPLETE, **not deployed** | `npm run test:auth-security`: 18/18. On 2026-12-15 production still gave the old response, so the fix is not live. | Set `JWT_SECRET` and `GOOGLE_CLIENT_ID` in Vercel, then merge and deploy (see `docs/security/AUTH-HOTFIX-S1-DEPLOYMENT.md` on that branch). **Most urgent item.** |
| F2 authorization fix | `hotfix/cross-user-references` (`21efa99`) | COMPLETE | `node testCrossUserReferences.js`: 14/14 on the fix; 10 fail on `main` | Approve push and PR. Deploy after S1. |
| F1 remove production demo seeding | `hotfix/remove-demo-seed` (`c6a275b`) | COMPLETE | `node testNoDemoSeed.js`: 6/6 on the fix; 6/6 fail on `main`. Regression scripts pass. | Approve push and PR. Then, separately, run the read-only Atlas checks and approve removing the existing demo account. |
| F3 test database isolation | `fix/test-db-isolation` (`481d45e`, stacked on S1) | COMPLETE | `node testTestDbGuard.js`: 8/8. With a remote `MONGODB_URI` set, the milestone scripts ran on a local in-memory DB. | Approve push and PR after S1 merges. |
| CORS for the Android app | `fix/cors-capacitor-origins` (`27395b5`) | COMPLETE, not deployed | `node testCorsOrigins.js`: 9/9 on the fix; 2 fail on `main`. In production, the preflight from the app origins currently returns 500. | Approve push, PR and deploy. **The Android app cannot reach the API until this is live.** |

## P1: Android platform

| Item | Status | Evidence / notes |
|---|---|---|
| Capacitor 9.2.0 (core, android, cli) | COMPLETE | `57d5409`. Lockfile adds only the Capacitor tree. |
| Native builds use the HTTPS production API | COMPLETE | `31bc734`. 6 unit tests. A non-HTTPS override is ignored in release builds. |
| Client unit test runner (`npm test`) | COMPLETE | `8066508`. `node:test`, no new dependency. |
| Android toolchain (JDK 21, Android Studio, SDK 37, adb) | **BLOCKED** | Nothing installed on this Mac. Owner installs it; see `ANDROID-ENVIRONMENT-SETUP.md`. |
| App ID and display name | **BLOCKED** | Proposed: `com.msabbirhossen.lifeos`, "Life OS". It is permanent once published, so it needs owner confirmation before `npx cap add android`. |
| `capacitor.config`, `npx cap add android`, `allowBackup=false` | NOT STARTED | Waits on the app ID. |
| Splash screen, icon, status bar, back button, keyboard | NOT STARTED | Waits on the native project. |
| First debug APK on the Redmi | **BLOCKED** | Needs the toolchain, the app ID and USB debugging enabled. No device testing has been done. |

## P2: Mobile features

| Item | Status | Evidence / notes |
|---|---|---|
| Secure token storage (Android Keystore) | COMPLETE (web-verified only) | `9d7ef68` plugin, `f16a13a` store and 10 tests, `57bb389` integration. Web build, lint (106 warnings, the existing baseline; 0 errors) and 16/16 unit tests pass. **Not yet run on a device.** |
| Email and password sign-in on Android | NOT STARTED | Needs the CORS fix deployed and an APK. |
| Google sign-in on Android | Deferred | The web Google flow does not work inside a WebView. It would need a native plugin and an Android OAuth client. Beta uses email and password. |
| Mobile navigation (bottom bar, safe areas) | NOT STARTED | |
| Dashboard, Habits, Journal, Study, Finance on mobile | NOT STARTED | |

## P3: QA and release

| Item | Status |
|---|---|
| Device QA checklist on the Redmi | NOT STARTED |
| `ANDROID-BETA-RELEASE.md` (build, sign, install steps) | NOT STARTED |
| Release signing key | NOT STARTED. The owner creates and keeps the key; it is never committed. |

## Owner actions, in priority order

1. **Deploy S1.** Set the Vercel environment variables, then merge and deploy.
2. **Approve pushing and PRs** for the CORS fix, F2, F1 and F3, and deploy CORS and F2.
3. **Install the Android toolchain** (`ANDROID-ENVIRONMENT-SETUP.md`, section 2).
4. **Confirm the app ID** `com.msabbirhossen.lifeos` and the name "Life OS".
5. **Enable USB debugging** and **Install via USB** on the Redmi.
6. Run the read-only Atlas checks, then approve removing the production demo account.

## Known risks (not yet scheduled)

- `npm audit --omit=dev` in `client/` reports existing advisories (6 high, 1 moderate) in axios, follow-redirects, nanoid, react-router, react-router-dom, source-map-js and vite. None come from Capacitor. To review before release.
- Further server hardening items are tracked privately by the owner. They are not listed here because the repository is public.
