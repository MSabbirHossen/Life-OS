# API Inventory

Taken from `server/server.js` and `server/routes/*.js` on 2026-12-13 (commit `7f7cb53`).

- **Production base URL:** `https://life-os-lime-pi.vercel.app/api`.
- **Development base URL:** `/api`, which the Vite proxy forwards to `http://localhost:5050`.
- 🔒 means the route requires `Authorization: Bearer <jwt>` (the `protect` middleware).

## Mounting and aliases

| Mount | Router | Notes |
| --- | --- | --- |
| `/api/auth`, `/api/users` | authRoutes | alias |
| `/api/dashboard` | dashboardRoutes | |
| `/api/journal` | journalRoutes | |
| `/api/time-tracker` | timeTrackerRoutes | |
| `/api/finance` | financeRoutes | |
| `/api/habits` | habitsRoutes | |
| `/api/health-module` **and** `/api` | healthRoutes | Mounted on bare `/api`, so `/api/meals` and similar paths resolve here |
| `/api/islamic` | islamicRoutes | |
| `/api/study` | studyRoutes | |
| `/api/goals` | goalsRoutes | |
| `/api/reports`, `/api/backup` | reportsRoutes | alias |
| `/api/fasting` | fastingRoutes | intermittent fasting |
| `/api/health` | inline (`server.js`) | public; also reveals DB metadata (finding S4) |

## Auth (`/api/auth`)

| Method | Path | Auth | Notes |
| --- | --- | --- | --- |
| POST | `/register` | rate-limited | returns the user and a `token` |
| POST | `/login` | rate-limited | returns the user and a `token` |
| POST | `/google` | **none, not rate-limited** | body `{ credential \| accessToken \| testUser }`. **Finding S1: anyone can sign in as any account** |
| GET | `/profile` | 🔒 | |
| PUT | `/profile` | 🔒 | |

## Dashboard (`/api/dashboard`) 🔒
| GET | `/`, `/summary` |
| --- | --- |

## Journal (`/api/journal`) 🔒
| Method | Path |
| --- | --- |
| GET | `/prompt` |
| GET, POST | `/` |
| GET | `/:id/ink` (handwriting; entries only say `hasInk`) |
| PUT, DELETE | `/:id` |

## Time Tracker (`/api/time-tracker`) 🔒
| Method | Path |
| --- | --- |
| GET | `/activities`, `/summary` |
| GET, POST | `/logs`, `/` |
| PUT, DELETE | `/logs/:id`, `/:id` |

## Finance (`/api/finance`) 🔒
| Method | Path |
| --- | --- |
| GET, POST | `/`, `/transactions` |
| POST | `/transfer` |
| GET | `/summary`, `/meta` |
| PUT, DELETE | `/transactions/:id`, `/:id` |

## Habits (`/api/habits`) 🔒
| Method | Path |
| --- | --- |
| GET | `/heatmap` |
| POST | `/:id/log`, `/:id/toggle` (the same handler: toggles the log) |
| GET, POST | `/` |
| PUT, DELETE | `/:id` |

## Health: calories and fitness (`/api/...` and `/api/health-module/...`) 🔒
| Method | Path |
| --- | --- |
| GET | `/summary` *(at bare `/api` this is `/api/summary`)* |
| GET | `/food-items/frequent`, `/food-items/search`, `/workout-types/search` |
| GET, POST | `/meals` |
| POST | `/meals/scan` |
| PUT, DELETE | `/meals/:id` |
| GET, POST | `/workouts` |
| PUT, DELETE | `/workouts/:id` |
| GET, POST | `/body-metrics` |
| PUT, DELETE | `/body-metrics/:id` |
| GET, POST | `/water` |

## Intermittent fasting (`/api/fasting`) 🔒
| Method | Path |
| --- | --- |
| GET | `/` |
| PUT, POST | `/state` |
| POST | `/record`, `/adjust`, `/reset`, `/sync` |

## Islamic (`/api/islamic`) 🔒
| Method | Path |
| --- | --- |
| GET, POST | `/salah` |
| GET | `/salah/summary` |
| GET, POST | `/qada` |
| GET, POST | `/hadith` |
| PUT, DELETE | `/hadith/:id` |
| GET, POST | `/vows` |
| PUT, DELETE | `/vows/:id` |
| GET, POST | `/quran` |
| PUT, DELETE | `/quran/:id` |
| GET, POST | `/adhkar` |
| GET, POST | `/fasts` |
| GET | `/fasts/summary` |
| DELETE | `/fasts/:id` |

## Study (`/api/study`) 🔒
| Method | Path |
| --- | --- |
| GET, POST | `/` |
| GET | `/subjects` |
| GET, POST | `/topics` |
| PUT, DELETE | `/topics/:id` |
| PUT, DELETE | `/:id` |

## Goals (`/api/goals`) 🔒
| Method | Path |
| --- | --- |
| GET, POST | `/` |
| PUT, DELETE | `/:id` |

## Reports and backup (`/api/reports` = `/api/backup`) 🔒
| Method | Path |
| --- | --- |
| GET, POST | `/reviews` (POST creates or updates) |
| DELETE | `/reviews/:id` |
| GET | `/export`, `/export/json` (full JSON export of the user's data) |

## Notes for mobile

- **Idempotency:** the toggle endpoints (`/habits/:id/toggle`) and the counters (`/fasting/adjust` with `delta`, `/islamic/qada` POST with `incrementCompleted`) are **not idempotent** (checked in the controllers). A request that is sent again flips or increments the value twice. Never retry these automatically (Phase 5).
- The upsert-style endpoints (`/reports/reviews` POST, `/islamic/salah` POST, `/water` POST) also need checking for retry safety before any offline queue is built.
