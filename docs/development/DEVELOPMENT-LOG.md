# Development Log — Life-OS Mobile v1

Each entry records verified, completed work only. Commit hashes refer to `feature/mobile-v1` unless noted otherwise.

Entry format:

```
## YYYY-MM-DD — <phase / task>
- Changed:
- Files:
- Checks:
- Commits:
- Remaining issues:
```

---

## 2026-12-13 — Git workflow preparation

- Changed: created the `feature/mobile-v1` branch from `main` at `7f7cb53`; added the Git workflow audit and this log.
- Files: `docs/development/GIT-WORKFLOW-AUDIT.md`, `docs/development/DEVELOPMENT-LOG.md`
- Checks: reviewed the documentation diff, ran a secret scan of staged files, and confirmed that only the intended files were staged.
- Commits: see `git log --oneline main..feature/mobile-v1`. (A commit can't list its own hash, so hashes for this entry are recorded in the next entry.)
- Remaining issues:
  - Uncommitted lockfile changes (`package-lock.json`, `client/package-lock.json`, `server/package-lock.json`) and the untracked `CLAUDE.md` are left for the owner to decide on.
  - The `gh` CLI is not installed, so branch protection and PR settings were not verified.
  - Nothing has been pushed.

## 2026-12-13 — Phase 0: repository and architecture audit

- Changed: audited the repository and the live deployment; documented the architecture, modules, routes, API, auth, quality baseline, mobile compatibility, security findings and a recommended sequence. No application code was changed.
- Files: `docs/mobile/PHASE-0-AUDIT.md`, `docs/mobile/API-INVENTORY.md`
- Checks:
  - `npm run lint` (client): 0 errors, 106 warnings
  - `npm run build`: passed
  - `npm run test:features`: 13/13 passed
  - Live probes: `/api/health` returned `connected`; CORS preflight from `capacitor://localhost` and `https://localhost` returned HTTP 500
  - Toolchain check: no Xcode, JDK or Android SDK on this machine
- Commits:
  - Git preparation (previous entry): `8c4d980` docs(git): add Git workflow audit for mobile v1; `6082f7d` docs(git): add mobile development log
  - This entry: `42f8b57` docs(mobile): add Phase 0 repository and architecture audit; `6c09110` docs(mobile): add API endpoint inventory
- Remaining issues:
  - Critical security finding S1 (anyone can sign in as any account through `/api/auth/google`) is live in production
  - Decisions D1–D7 are open (see the audit, section 10)
  - The native toolchains are not installed

## 2026-12-15 — Android beta: Capacitor, native API URL, secure token storage

- Changed:
  - Added Capacitor 9.2.0. Native builds now always use the HTTPS production API.
  - Added a `node:test` client test script.
  - Added Keystore-backed token storage for native builds, and routed every token read and write through it.
  - Wrote the Android environment setup guide and the December 31 execution status.
- Files:
  - `client/package.json`, `client/package-lock.json`
  - `client/src/utils/apiConfig.js`, `client/src/utils/api.js`
  - `client/src/utils/tokenStore.js`, `client/src/utils/authToken.js`
  - `client/src/main.jsx`, `client/src/context/AuthContext.jsx`
  - `client/src/utils/fastingService.js`, `client/src/components/FastingTimer.jsx`
  - `client/tests/*.test.mjs`
  - `docs/mobile/ANDROID-ENVIRONMENT-SETUP.md`, `docs/mobile/DECEMBER-31-EXECUTION-STATUS.md`
- Checks:
  - `npm run build`: passed
  - `npm run lint`: 0 errors, 106 warnings (the existing baseline; no new warnings)
  - `npm test`: 16/16 passed
  - The production API URL is present in the built bundle
- Commits:
  - `57d5409` build(mobile): add Capacitor 9.2.0 core, Android platform and CLI
  - `31bc734` feat(mobile): use the HTTPS production API in native builds
  - `8066508` build(client): add npm test script using the Node test runner
  - `9d7ef68` build(mobile): add capacitor-secure-storage-plugin 0.15.0
  - `f16a13a` feat(mobile): add platform-aware auth token store
  - `57bb389` feat(mobile): route auth token access through the secure token store
- Remaining issues:
  - The Android toolchain is not installed and the app ID is not confirmed, so there is no native project or APK yet.
  - Secure storage has only been verified in the web build, not on a device.
  - The security fixes (S1, F2, F1, F3) and the CORS fix are committed on local branches only; they are not pushed or deployed.

## 2026-12-15 — Android project, hardening, icon, app shell

- Changed:
  - Created the Android project with the approved identity (`com.msabbirhossen.lifeos`, "Life OS").
  - Disabled backup and data transfer, and blocked cleartext traffic.
  - Added the vector launcher icon and launch splash.
  - Added the native app shell: bottom tabs, safe areas, back button, keyboard handling, offline banner.
  - Made sign-in email-only inside the app.
  - Added retryable load errors to the five beta modules.
  - Wrote the beta build and install guide.
- Files: `client/capacitor.config.json`, `client/android/**`, `client/src/**` (see the commits), `client/tests/*.test.mjs`, `docs/mobile/*.md`
- Checks:
  - `npm run build`: passed
  - `npm run lint`: 0 errors, 106 warnings (the existing baseline)
  - `npm test`: 33/33 passed
  - `npx cap sync android`: passed
  - Headless Chrome preview at 393×873: inspected
  - Gradle: not run (no JDK or SDK installed)
- Commits: `ff065be`, `ce789a9`, `4f3a32e`, `e51d287`, `6ed4651`, `03fa35a`, `9ad959e`, `97f090f`, `17ce4d2`
- Remaining issues:
  - Android toolchain not installed, so no APK and no device testing yet.
  - The CORS fix and S1 are not deployed.
