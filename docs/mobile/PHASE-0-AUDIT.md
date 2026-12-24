# Phase 0 — Repository and Architecture Audit

**Audit date:** 2026-12-13
**Branch:** `feature/mobile-v1`, from `main` at `7f7cb53`
**Status:** Complete. Application code was not modified.

Everything below was checked against the source, the installed `node_modules`, or the live deployment. Items marked *unverified* could not be checked from this machine.

---

## 1. Verified architecture

```
Browser ──► lifeosclient.vercel.app (static Vite build, client/vercel.json)
               │  /api/* rewrite
               ▼
           lifeosserver.vercel.app (Express 5 as a Vercel function: api/index.js → server/server.js)
               │
               ▼
           MongoDB Atlas (cluster0.*.mongodb.net / lifeOsDB)
```

- **Monorepo:** the root `package.json` uses its `postinstall` to install `client/` and `server/`. npm is the package manager (`package-lock.json` in all three folders). The code uses JavaScript ES modules only; there is no TypeScript.
- **Client:** a single-page app (SPA) built with Vite, using `BrowserRouter`. All 16 pages are lazy-loaded. The global `selectedDate` state lives in `App.jsx`. Desktop navigation is a sidebar that becomes a slide-in drawer on mobile (`Sidebar.jsx`), with a top `Header`.
- **API client:** a single shared axios instance, `client/src/utils/api.js`:
  - In development the base URL is `/api` (Vite proxies it to `:5000`). In production it is `VITE_API_URL`, falling back to `/api`.
  - The JWT is read from `localStorage.lifeos_token` and sent as `Authorization: Bearer`.
  - Responses are cached (stale-while-revalidate) in memory and `sessionStorage`, and the whole cache is cleared on every successful POST, PUT, PATCH or DELETE.
  - A 401 or 403 clears the stored session and dispatches `lifeos-session-expired`.
- **Server:** routes (`routes/*Routes.js`) call controllers (`controllers/*Controller.js`), which use models (`models/*.js`, 25 Mongoose models). `protect` is the JWT check in the auth middleware.
- **Production API:** `https://lifeosserver.vercel.app` is live over HTTPS. `GET /api/health` returned `dbState: connected` and `environment: production` on 2026-12-13. **A production HTTPS URL exists, so it is not a blocker.**
- **Guest mode:** every page renders without signing in. Changes made as a guest stay in the page and are never saved.
- **PWA / mobile:** there is no web app manifest, no service worker, and no Capacitor, `android/` or `ios/` files.

## 2. Actual dependency versions (installed)

| Package | Declared | Installed |
| --- | --- | --- |
| react / react-dom | ^19.2.8 | 19.2.8 |
| vite | ^8.2.0 | 8.3.8 |
| @vitejs/plugin-react | ^6.0.4 | 6.0.5 |
| react-router-dom | ^7.18.2 | 7.18.2 |
| tailwindcss / @tailwindcss/vite | ^4.3.3 | 4.3.3 |
| axios | ^1.19.0 | 1.21.1 |
| recharts | ^3.10.1 | 3.10.1 |
| oxlint | ^1.75.0 | 1.77.0 |
| express | ^5.2.1 | 5.2.1 |
| mongoose | ^9.1.5 | 9.12.3 |
| jsonwebtoken | ^9.0.3 | 9.0.3 |
| google-auth-library (server) | ^11.0.2 | 11.0.2 |
| mongodb-memory-server | ^11.2.0 | 11.2.0 |
| Node / npm (local) | — | 24.22.3 / 11.19.1 |

Notes:

- The root `package.json` lists a second copy of the server dependencies, including `google-auth-library ^9`. The Vercel function resolves `server/node_modules` (v11). The duplicate is harmless but confusing.
- `@tanstack/react-query` is installed but never imported.
- Three lockfiles have uncommitted version updates (see `docs/development/GIT-WORKFLOW-AUDIT.md`).

**Capacitor (npm registry, 2026-12-13):** `@capacitor/core`, `cli`, `android` and `ios` are all at 9.2.0. The CLI needs Node ≥ 24.0.0, which the local Node 24.22.3 meets. Capacitor takes any static build output, so React 19 and Vite 8 pose no compatibility problem (`webDir: client/dist`).

## 3. Module inventory

| # | Product module | Pages (route) | Server router(s) |
| --- | --- | --- | --- |
| 1 | Dashboard | `Dashboard.jsx` (`/dashboard`) | `/api/dashboard` |
| 2 | Journal | `Journal.jsx` (`/journal`) | `/api/journal` |
| 3 | Time Tracker | `TimeTracker.jsx` (`/time-tracker`) | `/api/time-tracker` |
| 4 | Finance | `FinanceTracker.jsx` (`/finance`) | `/api/finance` |
| 5 | Habits | `HabitsTracker.jsx` (`/habits`) | `/api/habits` |
| 6 | Calorie & Fitness | `CalorieTracker.jsx` (`/calories`), `FitnessTracker.jsx` (`/fitness`), `FastingTimer` component | `/api` health router, `/api/fasting` |
| 7 | Islamic | `IslamicTracker.jsx` (`/islamic`), `IslamicFastingTracker.jsx` (`/islamic-fasting`), `QadaMatrix.jsx` (`/qada-matrix`), `AdhkarCounter` | `/api/islamic` |
| 8 | Study | `StudyTracker.jsx` (`/study`) | `/api/study` |
| 9 | Goals | `GoalsTracker.jsx` (`/goals`) | `/api/goals` |
| 10 | Reports & Export | `Reports.jsx` (`/reports`); export also in `Settings.jsx` | `/api/reports` (= `/api/backup`) |
| — | Supporting | `Auth.jsx` (`/login`, `/register`), `Settings.jsx`, `DeveloperInfo.jsx` | `/api/auth` (= `/api/users`) |

All ten modules have both a page and a backend. Their completeness was judged from code and from the server test scripts, not by manual use.

## 4. Route inventory (client, `App.jsx`)

| Path | Element | Notes |
| --- | --- | --- |
| `/login`, `/register` | `Auth` | `PublicOnlyRoute`: redirects to `/dashboard` when signed in |
| `/` | → `/dashboard` | redirect |
| `/dashboard`, `/journal`, `/time-tracker`, `/study`, `/fitness`, `/calories`, `/finance`, `/islamic`, `/islamic-fasting`, `/qada-matrix`, `/habits`, `/goals`, `/reports`, `/settings` | tracker pages | `AppRoute`, open to guests; each receives `selectedDate` and `setSelectedDate` |
| `/developer` | `DeveloperInfo` | `AppRoute` |
| `/sawm` | → `/islamic-fasting` | redirect |
| `*` | → `/dashboard` | catch-all |

The sidebar groups these 15 destinations under 5 headings: Dashboard / Productivity (habits, goals, time, study, journal) / Health & Wealth (fitness, calories, finance) / Deen (islamic, fasting, qada) / System (reports, settings, developer).

## 5. API endpoint inventory

The full list is in [API-INVENTORY.md](API-INVENTORY.md). In summary: 12 routers and about 75 method+path pairs. Every router except auth applies `protect` to all of its routes. Each user-owned model has an indexed `userId`; the exceptions are `User` and `JournalPrompt` (shared reference data). Spot-checks found every controller filtering by `req.user._id`, but not every handler was reviewed. Phase 6 includes a full authorization review.

## 6. Authentication assessment

| Aspect | Current behavior | Mobile implication |
| --- | --- | --- |
| Methods | Email and password (bcrypt), and Google (GSI ID token or OAuth2 access token) | Google needs a different flow on mobile (see 8.3) |
| Token | HS256 JWT `{ id }`, **expires after 3650 days** | Effectively permanent. There is no refresh token and no server-side revocation |
| Logout | Client only: removes the token from localStorage | A copied token stays valid for 10 years |
| Storage | `localStorage.lifeos_token`, `lifeos_user` | Must move to Keychain or Keystore on mobile |
| Expiry handling | The axios interceptor and `AuthContext` clear the session on 401 or 403 | Reusable as-is |
| Rate limiting | `/register` and `/login` limited to 15 per 15 min; **`/google` is not limited** | — |
| CSRF / cookies | `withCredentials: true` is set, but auth uses the Bearer header only | No impact |

The session model (a Bearer JWT) works on mobile as it is. Only the place where the token is stored has to change.

## 7. Current web quality baseline

| Check | Command | Result |
| --- | --- | --- |
| Lint | `npm run lint` (client) | **0 errors, 106 warnings.** Mostly unused imports or variables, plus some `react-hooks/exhaustive-deps` |
| Production build | `npm run build` | **Passed** (268 ms). The largest chunks are `vendor-charts` at 395 kB and `index` at 286 kB, uncompressed |
| Server feature tests | `npm run test:features` | **Passed: 13 of 13 requirements** (uses an in-memory MongoDB) |
| Other server scripts | `server/test*.js` | Not run in this audit |
| Client tests | — | **None exist** |
| CI | — | **None** (no `.github/workflows`) |

## 8. Mobile compatibility assessment

### 8.1 What works unchanged
- The Vite build output can be loaded straight into a Capacitor WebView.
- All API traffic already goes through one axios instance, so it can be pointed at an absolute HTTPS base URL with `VITE_API_URL`.
- The design already has dark and light themes, RTL support (Arabic), and `env(safe-area-inset-*)` custom properties in `theme.css` (around line 718).
- A mobile drawer already exists.

### 8.2 What breaks or needs work in a WebView

| # | Issue | Evidence | Fix direction |
| --- | --- | --- | --- |
| M1 | **The production API rejects Capacitor origins.** In production, CORS allows only listed origins and `*.vercel.app`. A preflight from `capacitor://localhost` or `https://localhost` returned **HTTP 500** | `server/server.js` CORS callback; live `curl` on 2026-12-13 | A small backend change: add the Capacitor origins to the allow list |
| M2 | **Safe-area insets are always 0 on iOS.** The viewport meta lacks `viewport-fit=cover` | `client/index.html` | One-line change, plus layout padding |
| M3 | **Google sign-in will not work in the WebView.** It relies on the GSI script (`accounts.google.com/gsi/client`). Google blocks embedded-WebView OAuth, and the app origin is not a registered JavaScript origin | `Auth.jsx` lines 161–278 | A native Google sign-in plugin that sends an ID token to the existing `/api/auth/google` (the endpoint already accepts `credential`). Email login works in the meantime |
| M4 | **Data export download fails.** It uses a `data:` URI on `<a download>`, which Android and iOS WebViews ignore | `Reports.jsx:90`, `Settings.jsx:186` | Use `@capacitor/filesystem` and `@capacitor/share` on native, and keep the current code on web |
| M5 | **The token is in localStorage** | `AuthContext.jsx`, `api.js` | A secure-storage plugin. The token must then be read asynchronously, which affects the request interceptor and the initial auth state |
| M6 | **Some links reload the whole page.** `window.location.href = '/login'` reloads the WebView | `alerts.js:296`, `Header.jsx:289` | Use router navigation instead |
| M7 | **`window.open` and `navigator.clipboard`** behave differently or can fail on native | `DeveloperInfo.jsx` | Use `@capacitor/browser` |
| M8 | **No bottom navigation, Android back-button handling, status-bar or keyboard handling** | — | Phase 1 and Phase 3 work |
| M9 | **Fonts load from Google Fonts over the network.** With no connection, the app falls back to system fonts | `index.html` | Optional: bundle the fonts locally |

### 8.3 Local toolchain (this Mac)

| Requirement | Status |
| --- | --- |
| macOS | 27.2.1 |
| Xcode | **Not installed.** Only the Command Line Tools are present (`xcodebuild` is unavailable) |
| CocoaPods | **Not installed** (`pod` not found). It may not be needed if Capacitor 9 generates iOS projects with Swift Package Manager; check when installing |
| JDK | **Not installed** ("Unable to locate a Java Runtime") |
| Android Studio / SDK / adb | **Not installed** |
| iOS Simulator | Unavailable without Xcode |

**Neither native project can be built or launched on this machine yet.** Phase 2's exit gate is blocked until Xcode, a JDK and the Android SDK are installed.

## 9. Security concerns

| ID | Severity | Finding | Location |
| --- | --- | --- | --- |
| **S1** | **Critical** | **Anyone can sign in as any account.** `POST /api/auth/google` accepts `{ testUser: { email } }`, issues a JWT for whatever user has that email, and links a Google ID to it. Fallback step 3 also *decodes an unsigned, unverified* `credential` JWT and trusts its `email`. Both paths are live in production and are not rate-limited. This was confirmed by reading the code; it was **not** tried against production | `server/controllers/authController.js` (around lines 164–190 and 219–235) |
| S2 | High | A hard-coded fallback JWT secret is used when `JWT_SECRET` is unset. It is the same string in the auth middleware and the auth controller | `middleware/auth.js`, `authController.js:8` |
| S3 | High | Sessions last 10 years with no revocation, so a stolen token works until it expires | `authController.js:9` |
| S4 | Medium | The public `/api/health` reveals the Atlas shard hostname, the cluster name, the database name and the error text | `server.js` `/api/health` |
| S5 | Medium | When the server is down, the auth middleware returns raw database error text (`error: dbError.message`) | `middleware/auth.js` |
| S6 | Low | In non-production environments, CORS allows every origin. The server outside Vercel silently falls back to an in-memory database | `server.js`, `config/db.js` |
| S7 | Low | The cached user profile and API responses are stored unencrypted in `localStorage` and `sessionStorage`. On mobile this data stays inside the app sandbox | `AuthContext.jsx`, `api.js` |

S1 affects the **live web app today**, independent of mobile. It should be fixed on `main` as a hotfix, not wait for the mobile work.

## 10. Risks and unresolved decisions

### Decisions needed from the owner

| # | Decision | Why it blocks |
| --- | --- | --- |
| D1 | **The S1 fix.** Remove the `testUser` fallback and the unverified-decode fallback, and update the 3 test scripts that use `testUser`. Fix it on `main` (hotfix) or on this branch? | Changes the authentication behavior of the live product |
| D2 | **App identifiers**, for example `com.msabbirhossen.lifeos` for both the Android `applicationId` and the iOS bundle ID, plus the display name "Life OS" | These become permanent once published |
| D3 | **Backend CORS change (M1)** to allow `capacitor://localhost` and `https://localhost` | A backend change that has to be deployed to Vercel |
| D4 | **The mobile Google sign-in approach.** Use a native plugin, which needs Android and iOS OAuth clients in Google Cloud Console, or ship v1 with email login only | Needs Google Cloud setup by the owner |
| D5 | **Session hardening (S3).** Keep the 3650-day token, which is acceptable once it is stored securely, or shorten it and add refresh or revocation | Changes the authentication architecture |
| D6 | **Mobile navigation mapping** (proposal in section 11) | Shapes all of Phase 1 |
| D7 | **Guest mode on mobile.** Keep browsing without an account, or require sign-in | Affects the first-launch experience |

### Risks
- There is no client test framework, so UI regressions can only be caught by hand or by tests added later.
- The native toolchains are missing (section 8.3).
- iOS work needs a paid Apple Developer account for devices and TestFlight. *Unverified* whether one is available.
- The README is out of date (section 12).

## 11. Recommended implementation sequence (smallest safe steps)

1. **Fix S1 on `main` first** (after D1), with the updated server test scripts.
2. **Install the toolchains:** Xcode from the App Store, then `sudo xcode-select -s /Applications/Xcode.app`, plus Android Studio (which bundles a JDK and the SDK). The owner does this.
3. **Phase 2 before Phase 1.** Adding Capacitor first creates a native shell, so the mobile UI can then be tested in real WebViews rather than only in desktop browser emulation:
   1. `build(mobile): add Capacitor core and CLI` (in `client/`)
   2. `feat(mobile): add Capacitor configuration` (needs D2)
   3. `feat(mobile): add Android platform`, then `feat(mobile): add iOS platform`
   4. `fix(server): allow Capacitor origins in CORS` (needs D3)
   5. `feat(mobile): set production API URL for native builds` (`.env.production`, with no secrets)
4. **Phase 1 (UI):** `viewport-fit=cover`; a bottom tab bar shown only below the `lg` breakpoint; safe-area padding; replace full-page reloads with router navigation. The proposed tabs, mapped to the real routes:
   - **Home:** `/dashboard`
   - **Daily:** `/habits`, `/time-tracker`, `/journal`, `/islamic` (salah, Quran, adhkar)
   - **Insights:** `/reports`, `/goals`, `/study`
   - **Finance:** `/finance`
   - **More:** `/fitness`, `/calories`, `/islamic-fasting`, `/qada-matrix`, `/settings`, `/developer`
5. **Phase 3:** a secure-storage adapter behind one async `tokenStore` module (keeping localStorage on web); status bar, keyboard, Android back button, app resume and network plugins.
6. **Phase 4:** go module by module in the order given in the brief. Fix the export (M4) when the Reports module is done.
7. **Phases 5–7** as described in the brief.

## 12. README and source inconsistencies

| README says | Actually |
| --- | --- |
| React 18 | React 19.2.8 |
| "Vanilla CSS Design System" | Tailwind CSS v4 with `@theme` tokens in `styles/theme.css` |
| Dev client on `http://localhost:5173`; `CLIENT_ORIGIN=http://localhost:5173` | Vite runs on port **3000** (`vite.config.js`) |
| `git clone https://github.com/your-username/lifeos.git` | `https://github.com/MSabbirHossen/Life-OS.git` |
| (not mentioned) | Lint uses oxlint; there is no test runner; Vercel deploys the client and the API separately (`lifeosclient` and `lifeosserver`) |
