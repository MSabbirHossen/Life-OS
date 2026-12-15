# Android beta: execution status (target 2026-12-31)

**Goal:** by 2026-12-31 (Asia/Riyadh), have an installable Life OS Android beta running on the owner's Redmi Note 11 Pro.

**Last updated:** 2026-12-15 16:30 (Asia/Riyadh)

**Statuses:**
- NOT STARTED.
- IN PROGRESS.
- BLOCKED (the owner action needed is named).
- COMPLETE (code committed locally and checked with the commands listed; not run on a device).
- VERIFIED (checked on the Redmi or in production).

With the owner's authorization, Claude pushed, merged and triggered deployment of the CORS fix only (PR #1). Nothing else has been pushed, merged or deployed. Every other branch below is local unless marked otherwise. **Nothing has been verified on a device yet.**

## Approved application identity

Approved by the owner on 2026-12-15:

| Field | Value |
|---|---|
| Application ID | `com.msabbirhossen.lifeos` |
| Display name | Life OS |
| Target device | Redmi Note 11 Pro |
| Target | Android beta by 2026-12-31 |

These values are checked by `client/tests/androidConfig.test.mjs` across `capacitor.config.json`, `android/app/build.gradle` and `strings.xml`.

## Summary

| Priority | Area | Status |
|---|---|---|
| P0 | Security fixes | Code COMPLETE on local branches; **production deploy BLOCKED on owner approval** |
| P1 | Android project, icon, splash, hardening | COMPLETE |
| P1 | First debug APK | **BLOCKED**: no JDK or Android SDK on the build Mac |
| P2 | Secure session, app shell, beta modules | COMPLETE (web build and browser preview only) |
| P3 | Device QA and release | NOT STARTED (needs an APK) |

## Android toolchain (checked 2026-12-15 16:17)

| Component | Required | Present |
|---|---|---|
| Node / npm | Node 24 or later | Node 24.22.3 and npm 11.19.1: yes |
| JDK | 21 | **No** (`java_home -v 21`: "Unable to locate a Java Runtime") |
| Android SDK (platform 37, build-tools, platform-tools) | yes | **No** (`~/Library/Android/sdk` doesn't exist; `adb` not found) |
| Android Studio | current stable | **No** |

Gradle 9.8.2 and AGP 9.4.1 download automatically on the first build. Install steps are in `ANDROID-ENVIRONMENT-SETUP.md`.

## P0: Security

| Item | Branch (local head) | Status | Evidence | Owner action |
|---|---|---|---|---|
| S1 authentication hotfix | `hotfix/auth-account-takeover` (`99c1f73`, pushed by owner) | COMPLETE, **not deployed** | `npm run test:auth-security`: 18/18. On 2026-12-15 production still gave the pre-fix response. | Set `JWT_SECRET` and `GOOGLE_CLIENT_ID` in Vercel, then merge and deploy (`docs/security/AUTH-HOTFIX-S1-DEPLOYMENT.md` on that branch). **Most urgent.** |
| F2 authorization fix | `hotfix/cross-user-references` (`21efa99`) | COMPLETE | `node testCrossUserReferences.js`: 14/14 on the fix; 10 fail on `main` | Approve push and PR; deploy after S1 |
| F1 remove production demo seeding | `hotfix/remove-demo-seed` (`c6a275b`) | COMPLETE | `node testNoDemoSeed.js`: 6/6 on the fix; 6/6 fail on `main` | Approve push and PR; then the read-only Atlas checks and demo account removal |
| F3 test database isolation | `fix/test-db-isolation` (`481d45e`, stacked on S1) | COMPLETE | `node testTestDbGuard.js`: 8/8 | Approve push and PR after S1 merges |
| CORS for the Android app | `fix/cors-capacitor-origins` (`27395b5`), PR #1, merged to `main` as `6987f0b` | MERGED; **production API not updated** | Branch: `testCorsOrigins.js` 9/9 (main 7/9). Vercel production deployment `8568486494` of `6987f0b` succeeded (2026-12-15 16:23), but in the `sabb1rhossen` Vercel scope. At 16:30, `lifeosserver.vercel.app` still returned 500 for both app origins; the website origin still returned 204. | Redeploy `main` at `6987f0b` in the Vercel project that serves `lifeosserver.vercel.app` (earlier production deployments came from the `ms-hossen-s-projects` scope, last on 2026-09-29), or point the domain at the project that deploys from GitHub. **The app cannot sign in until this is live.** |

## P1: Android platform (`feature/mobile-v1`)

| Task | Status | Commit | Files | Checks |
|---|---|---|---|---|
| Capacitor 9.2.0 | COMPLETE | `57d5409` | `client/package.json`, lockfile | Build |
| HTTPS production API in native builds | COMPLETE | `31bc734` | `src/utils/apiConfig.js`, `src/utils/api.js`, `tests/apiConfig.test.mjs` | 6 unit tests |
| `npm test` (Node test runner) | COMPLETE | `8066508` | `client/package.json` | `npm test` |
| Plugins: app, splash-screen, keyboard, network (9.0.x, pinned, MIT, no install scripts) | COMPLETE | `ff065be`, `ce789a9` | `client/package.json`, lockfile | Build. The status-bar plugin was removed in favour of Capacitor's built-in SystemBars. |
| Android project with the approved identity | COMPLETE | `4f3a32e` | `client/capacitor.config.json`, `client/android/**` | `npx cap add android`; `applicationId` and `namespace` are `com.msabbirhossen.lifeos`; `app_name` is "Life OS" |
| Backup and data transfer disabled; cleartext blocked; signing keys gitignored | COMPLETE | `e51d287` | `AndroidManifest.xml`, `res/xml/data_extraction_rules.xml`, `android/.gitignore`, `tests/androidConfig.test.mjs` | Android config tests: 3 of 6 fail on the unmodified template, all pass now |
| Launcher icon (adaptive, plus monochrome) and launch splash from the existing Life OS mark | COMPLETE | `6ed4651` | `res/drawable/ic_launcher_*.xml`, `splash.xml`, `res/mipmap-anydpi/*`, `values/styles.xml` | XML parse check; geometry rendered and inspected (the mark sits inside the 66dp safe zone); test asserts no template PNGs remain |
| Debug APK | **BLOCKED** | – | – | Needs the JDK 21 and Android SDK install (owner) |

Vectors replace all density PNGs, so the icon is sharp at every density.

## P2: App features (`feature/mobile-v1`)

| Task | Status | Commit | Files | Checks |
|---|---|---|---|---|
| Keystore-backed session storage, one-time legacy migration, undecryptable data treated as signed out | COMPLETE | `9d7ef68`, `f16a13a`, `57bb389` | `src/utils/tokenStore.js`, `src/utils/authToken.js`, `AuthContext.jsx`, `api.js`, `main.jsx` | 10 token-store unit tests |
| Back button, overlay stack and system bar style logic | COMPLETE | `03fa35a` | `src/utils/nativeBack.js`, `tests/nativeBack.test.mjs` | 6 unit tests |
| App shell: bottom tabs (Home, Habits, Journal, Study, Finance), safe areas, back handling, keyboard, splash hide, offline banner | COMPLETE | `9ad959e` | `NativeShell.jsx`, `MobileTabBar.jsx`, `OfflineBanner.jsx`, `hooks/*`, `utils/platform.js`, `styles/theme.css`, `App.jsx`, `Sidebar.jsx`, `Modal.jsx`, `Header.jsx`, `i18n/*` | Build; headless Chrome at 393×873 with simulated insets: Dashboard, Habits, Finance and Login have no horizontal overflow, the header is below the status bar, and the tabs are above the gesture area. Production bundle contains no preview code. |
| Email-only sign-in in the app (Google web sign-in can't run in a WebView) | COMPLETE | `97f090f` | `pages/Auth.jsx`, `i18n/*` | Build; the website keeps Google sign-in |
| Retryable load-error state in the five beta modules | COMPLETE | `17ce4d2` | `utils/loadError.js`, `LoadErrorNotice.jsx`, the 5 pages, `i18n/*` | 4 unit tests; build |
| Google sign-in on Android | Deferred | – | – | Needs a native Google sign-in plugin and an Android OAuth client; not needed for the beta |

**Not yet checked:** the dark theme and the open drawer in the preview, the load-error notice in a running app, and everything on a real device.

### Checks for this milestone

Run in `client/` after the last commit (`17ce4d2`):

| Command | Result |
|---|---|
| `npm run build` | Passed |
| `npm run lint` (oxlint) | 0 errors, 106 warnings (the existing baseline; no new warnings) |
| `npm test` | 33 passed, 0 failed |
| `npx cap sync android` | Passed: 5 plugins (app, keyboard, network, splash-screen, secure storage) |
| `./gradlew assembleDebug` | **Not run**: no JDK or SDK |

## P3: QA and release

| Item | Status |
|---|---|
| Build and install guide | COMPLETE: `ANDROID-BETA-RELEASE.md` (steps not yet executed) |
| Device QA checklist (14 checks) | Written in `ANDROID-BETA-RELEASE.md`, section 4; NOT STARTED |
| Release signing key | NOT STARTED. The owner creates and keeps it; it is never committed. |

## Remaining blockers and owner actions, in order

1. **Deploy S1.** Set the Vercel environment variables, then merge and deploy.
2. **Redeploy the API project that serves `lifeosserver.vercel.app`** from `main` at `6987f0b`. The CORS fix is merged, but that project didn't deploy it. Also approve pushes and PRs for F2, F1 and F3.
3. **Install JDK 21 and Android Studio with SDK 37** (`ANDROID-ENVIRONMENT-SETUP.md`, section 2), then tell Claude. Claude will then run the Gradle build and report the APK path and size.
4. **On the Redmi:** enable USB debugging and Install via USB, then connect it by USB.
5. Then: install the APK and run the 14 checks in `ANDROID-BETA-RELEASE.md`, section 4.

## Known risks

- `npm audit --omit=dev` in `client/` reports existing advisories (6 high, 1 moderate) in axios, follow-redirects, nanoid, react-router, react-router-dom, source-map-js and vite. None come from Capacitor or the plugins. To review before release.
- The first Gradle build may surface errors that only a real build can find, such as resource or AGP version issues. Allow time for them before 2026-12-31.
- Further server hardening items are tracked privately by the owner. They are not listed here because the repository is public.
