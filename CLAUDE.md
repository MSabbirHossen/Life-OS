# CLAUDE.md

This file gives Claude Code (claude.ai/code) guidance for working in this repository.

## Project

Life OS is a single-user personal dashboard with many trackers: journal, time, finance, habits, calories/fitness, Islamic practice (salah, qada, fasting, Quran, adhkar), study, goals and reports. It is a JavaScript monorepo (ES modules everywhere, no TypeScript) with three parts:

- `client/`: React 19 + Vite 8 SPA, Tailwind CSS v4 (through `@tailwindcss/vite`), React Router 7, Recharts, lucide-react, SweetAlert2.
- `server/`: Express 5 + Mongoose 9 REST API with JWT auth (email/password and Google via `google-auth-library`).
- `api/index.js`: Vercel serverless wrapper that imports the Express `app` from `server/server.js`.

`lifeos-prd.md` and `lifeos-implementation-plan.md` are the original product spec and milestone plan (M1–M7). Parts of `README.md` are out of date: it says React 18, "Vanilla CSS" and port 5173.

## Commands

From the repo root (`npm install` triggers a `postinstall` that also installs `client/` and `server/`):

```bash
npm run dev            # server (nodemon, :5050) + client (vite, :3000) together via concurrently
npm run dev:server     # server only
npm run dev:client     # client only
npm run build          # production client build -> client/dist
npm run test:features  # node server/testAllRequirements.js
```

In `client/`: `npm run lint` (oxlint, config in `client/.oxlintrc.json`) and `npm run preview`.

**Tests**: there is no test runner. Every `server/test*.js` file is a standalone script that starts `mongodb-memory-server`, calls controllers directly with mock `req`/`res` objects, and logs ✓/✗. Run one with `node server/testM4.js` (or similar). Files: `testM2`–`testM6M7` (per milestone), `testAllRequirements`, `testAllFeatures`, `testNewModules`, `testStreakAndAuth`, `testGoogleAndEmailAuth`, `testHealth`, `testDb`.

## Environment

- `server/.env` (template: `server/.env.example`): `PORT`, `MONGODB_URI`, `JWT_SECRET`, `NODE_ENV`, `CLIENT_ORIGIN` (comma-separated), `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`.
- `client/.env` (template: `client/.env.example`): `VITE_API_URL` (used only in production builds), `VITE_GOOGLE_CLIENT_ID`.
- In dev the client always calls `/api`, and Vite proxies that to `http://localhost:5050` (`client/vite.config.js`).

## Backend architecture

- **Layout**: `routes/*Routes.js` → `controllers/*Controller.js` → `models/*.js`. Static reference data is in `config/` (finance categories, journal prompts, nutrition and workout datasets with calorie/macro calculators).
- **Mounting** (`server/server.js`): some routers are mounted twice, as aliases. `authRoutes` is on `/api/auth` and `/api/users`; `reportsRoutes` on `/api/reports` and `/api/backup`; `healthRoutes` on `/api/health-module` **and on bare `/api`**, which is how `/api/meals`, `/api/workouts`, `/api/body-metrics`, `/api/water`, `/api/food-items/search` and similar resolve. Add new health endpoints with that in mind so they don't collide with other `/api/*` paths.
- **Auth**: protected routers call `router.use(protect)` (`middleware/auth.js`). It reads `Authorization: Bearer <jwt>` and sets `req.user` (without `passwordHash`). Tokens are signed with `{ id }` and expire after 3650 days. Login routes are rate-limited to 15 requests per 15 minutes.
- **Data conventions**: every user-owned document has an indexed `userId`, and controllers must always filter by `req.user._id`. Daily logs store `date` as a **`YYYY-MM-DD` string**, not a Date. Range queries use string `$gte`/`$lte` on `from`/`to` query params, and models carry a `{ userId: 1, date: -1 }` index. Controllers wrap their work in `try/catch` and respond `res.status(…).json({ message })`.
- **DB connection** (`config/db.js`): the connection is cached between calls. Outside Vercel, the server checks first whether the Atlas host resolves over DNS; **if it doesn't, or if connecting fails, it silently falls back to an in-memory `mongodb-memory-server`, and that data is lost on restart.** On Vercel it connects to Atlas only. Every connection seeds a demo user (`demo@lifeos.app` / `password123`). Mongoose `bufferCommands` is off. An `/api` middleware retries the connection and returns 503 if the DB is down.
- `app.listen` runs only when `process.env.VERCEL` is unset. The app is exported for `api/index.js`.

## Frontend architecture

- **Routing** (`client/src/App.jsx`): all pages are lazy-loaded. `selectedDate` (a `YYYY-MM-DD` string) is global state that lives in `App`. It is passed as `selectedDate`/`setSelectedDate` props to `Layout`/`Header` and to **every tracker page**, so a new page should accept and use these props. `AppRoute` renders pages for guests and logged-in users alike; `PublicOnlyRoute` wraps `/login` and `/register`.
- **Guest mode**: people who are not logged in can browse every page, and `GuestBanner` is shown. Pages check `if (!user)` before a mutation and update only local state, usually calling `notifyGuestAction()` from `utils/alerts.js`. When the API returns 401/403 on a mutation, the axios interceptor shows a "Sign in first" dialog.
- **API client** (`client/src/utils/api.js`): a shared axios instance. It attaches `lifeos_token` from localStorage. `api.getCached(url, { ttl, forceFresh })` is a stale-while-revalidate cache stored in memory and sessionStorage. **Every successful POST/PUT/PATCH/DELETE clears the whole cache.** On 401/403 with a stored token, it clears auth and dispatches the `lifeos-session-expired` window event. `@tanstack/react-query` is a dependency but is not used.
- **Contexts** (`client/src/context/`): `AuthContext` (`useAuth`: user, login/logout; the user is cached in localStorage `lifeos_user`), `ThemeContext` (`lifeos_theme`: light/dark/system, applied as `data-theme` on `<html>`), `LanguageContext` (`useLanguage()` → `{ t, isRTL, ... }`, saved in `lifeos_language`).
- **i18n**: dictionaries are `client/src/i18n/{en,bn,ar}.js`, with Arabic as RTL. `t('section.key')` resolves nested keys and falls back to English. When you add UI text, add the key to all three files (`client/tests/i18n.test.mjs` fails otherwise, and also on words written straight into a page or English letters and digits in the Bangla and Arabic files). Write the way a person talks: short, plain, no marketing words. Layout uses `rtl:` Tailwind variants.
  - `useLanguage()` also gives `num`, `percent`, `qty(n, unit)`, `digits` and `name`. Never print a raw number, unit, date, time or currency code: use these, `utils/locale.js` or `utils/dateHelpers.js`.
  - Saved values stay in English (`Food & Dining`, `Boiled Egg`, `YYYY-MM-DD`). `name(value)` translates them for display from `i18n/names.js`; server messages go through `i18n/serverMessages.js`. Add new built-in items and messages there.
  - Use `NumberBox`/`PickerInput` (`components/LocalInputs.jsx`) or `NumberField`/`DateInput` for number, date and time fields, since the browser's own show English digits.
- **Styling**: Tailwind v4 with design tokens defined in `@theme` inside `client/src/styles/theme.css` (semantic classes such as `bg-bg`). Dark mode uses the custom variant `[data-theme=dark]`, not the `prefers-color-scheme` media query. Reuse the shared primitives in `client/src/components/` (`Card`, `Button`, `Modal`, `Badge`, `StatCard`, `PageHeader`, `EmptyState`, `DateInput`).
- **Alerts**: use the helpers in `utils/alerts.js` (`showSuccessToast`, `notifyError`, `confirmDelete`, `showConfirmDialog`, …), which are themed SweetAlert2 wrappers, instead of calling `Swal` directly. Successes and guest changes show as short notes that never block the page; errors and questions are dialogs that stay until answered. Item names passed to `notifyCreated`/`notifyUpdated`/`notifyDeleted` are translated through `toast.items`.
- **Cross-component sync** uses window CustomEvents: `utils/streakEvents.js` (`notifyStreakUpdate` / `subscribeStreakUpdates`) and `utils/fastingService.js` (intermittent-fasting state, kept in localStorage and synced with `/api/fasting`).
- **Dates**: use `utils/dateHelpers.js` (`getFormattedDate`, `formatDisplayDate`). Parse `YYYY-MM-DD` strings as local dates (`new Date(y, m-1, d)`), never with `new Date('YYYY-MM-DD')`, which parses as UTC and shifts the day. Recent commits fixed exactly this bug.

## Deployment

- **This repo is the source of truth.** `server/` and `client/` are also published to their own repos, [lifeosserver](https://github.com/MSabbirHossen/lifeosserver) and [lifeosclient](https://github.com/MSabbirHossen/lifeosclient), which Vercel deploys to `lifeosserver.vercel.app` and `lifeosclient.vercel.app`. After merging to `main`, run `npm run sync:repos` (`scripts/sync-repos.mjs`). It copies what is on `origin/main`, adds one commit to each repo and never force-pushes. Don't edit those repos directly: the sync stops if it finds changes that were never here.
- `client/vercel.json` is used only by `lifeosclient`; it sends `/api/*` to `lifeosserver`. The phone apps and this repo's own deployment use `life-os-lime-pi.vercel.app`.
- Root `vercel.json` builds the client to `client/dist`, rewrites `/api/*` to the serverless function `api/index.js`, and rewrites everything else to `index.html`. `client/vercel.json` and `firebase.json` (which serves `dist`) are alternative client-only deploys.
- CORS (`server/server.js`) allows a fixed list of origins, `CLIENT_ORIGIN`, any `*.vercel.app` origin, and every origin when `NODE_ENV` is not `production`.

## Misc

- The root `DeveloperInfo.jsx` re-exports `client/src/pages/DeveloperInfo`. `life-os.project.js` is project-showcase metadata (react-icons imports) and is not part of the app runtime.
- Commit messages follow Conventional Commits with a scope, for example `fix(dashboard): …` or `style(time): …`.
