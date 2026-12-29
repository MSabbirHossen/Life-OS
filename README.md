# Personal Life OS

A comprehensive, production-ready single-user personal operating system and dashboard. Built with React (Vite), TailwindCSS, Node.js (Express), and MongoDB (Mongoose).

**[Open the web app](https://life-os-lime-pi.vercel.app)** · **[Get the phone app](https://life-os-lime-pi.vercel.app/download)** · **[All releases](https://github.com/MSabbirHossen/Life-OS/releases)**

---

## 📑 Table of Contents

- [Screenshots](#-screenshots)
  - [Home, light and dark](#home-light-and-dark)
  - [Inside the app](#inside-the-app)
  - [On the phone](#on-the-phone)
- [Get the App](#-get-the-app)
- [Overview & Features](#-overview--features)
- [Architecture & Stack](#%EF%B8%8F-architecture--stack)
- [Quickstart & Development Setup](#-quickstart--development-setup)
- [Running Verification Test Suites](#-running-verification-test-suites)
- [Security & Production Hardening](#%EF%B8%8F-security--production-hardening)
- [Deployment & Rollback Strategy](#-deployment--rollback-strategy)
- [License](#-license)

---

## 📸 Screenshots

### Home, light and dark

<table>
  <tr>
    <td width="50%" align="center"><img src="docs/screenshots/home-light.webp" alt="Light: the home page"><br><sub><b>Light</b></sub></td>
    <td width="50%" align="center"><img src="docs/screenshots/home-dark.webp" alt="Dark: the home page"><br><sub><b>Dark</b></sub></td>
  </tr>
</table>

### Inside the app

<table>
  <tr>
    <td width="50%" align="center"><img src="docs/screenshots/calendar-light.webp" alt="Calendar"><br><sub><b>Calendar</b></sub></td>
    <td width="50%" align="center"><img src="docs/screenshots/finance-dark.webp" alt="Money"><br><sub><b>Money</b></sub></td>
  </tr>
  <tr>
    <td width="50%" align="center"><img src="docs/screenshots/islamic-light.webp" alt="Deen: salah, Quran and prayer times"><br><sub><b>Deen</b></sub></td>
    <td width="50%" align="center"><img src="docs/screenshots/habits-dark.webp" alt="Habits"><br><sub><b>Habits</b></sub></td>
  </tr>
  <tr>
    <td width="50%" align="center"><img src="docs/screenshots/planner-light.webp" alt="Workout planner"><br><sub><b>Workout planner</b></sub></td>
    <td width="50%" align="center"><img src="docs/screenshots/calories-dark.webp" alt="Food"><br><sub><b>Food</b></sub></td>
  </tr>
  <tr>
    <td width="50%" align="center"><img src="docs/screenshots/journal-light.webp" alt="Journal"><br><sub><b>Journal</b></sub></td>
    <td width="50%" align="center"><img src="docs/screenshots/study-dark.webp" alt="Study"><br><sub><b>Study</b></sub></td>
  </tr>
</table>

### On the phone

<table>
  <tr>
    <td width="25%" align="center"><img src="docs/screenshots/phone-dashboard-light.webp" alt="Today"><br><sub><b>Today</b></sub></td>
    <td width="25%" align="center"><img src="docs/screenshots/phone-islamic-dark.webp" alt="Deen"><br><sub><b>Deen</b></sub></td>
    <td width="25%" align="center"><img src="docs/screenshots/phone-habits-light.webp" alt="Habits"><br><sub><b>Habits</b></sub></td>
    <td width="25%" align="center"><img src="docs/screenshots/phone-finance-dark.webp" alt="Money"><br><sub><b>Money</b></sub></td>
  </tr>
</table>

<sub>All names and numbers in these pictures are sample data.</sub>

---

## 📱 Get the App

| Device | How to get it |
|---|---|
| Web | [life-os-lime-pi.vercel.app](https://life-os-lime-pi.vercel.app) |
| Android 8 or newer | [`life-os.apk`](https://github.com/MSabbirHossen/Life-OS/releases/latest/download/life-os.apk) or [`life-os.zip`](https://github.com/MSabbirHossen/Life-OS/releases/latest/download/life-os.zip) (the same app, zipped) |
| iPhone and iPad | Not in the App Store yet. Open the web app in Safari, tap **Share**, then **Add to Home Screen** |

**Installing on Android:** open the downloaded file, allow installing apps from that source if the phone asks, tap **Install**, then sign in. If you took the zip, unzip it first.

> The current Android app is a **test version**. When the final signed version comes out, uninstall this one before installing it.

In the web app, the same downloads are under **Get the app** in the profile menu, on the phone's **More** page and on the sign-in page.

To build the apps yourself or publish a new version, see [Android](docs/mobile/ANDROID-BETA-RELEASE.md) and [iOS](docs/mobile/IOS-SETUP.md).

---

## 🌟 Overview & Features

Life OS integrates 10 core personal management modules into a single, unified workspace:

1. **Dashboard:** Unified daily summary aggregating mood, tasks, salah status, time distribution, study hours, workouts, calories in/out, finance balance, and habit streaks.
2. **Journal:** Guided daily reflection engine with recency-weighted prompt selection, multi-select mood tags, and keyword auto-tagging (`#study`, `#fitness`, `#islamic`, `#finance`, `#productivity`).
3. **Time Tracker:** Category-based time logger with live duration auto-calculation and non-blocking overlap collision warning.
4. **Finance Tracker:** Expense and income tracker supporting custom categories, payment methods, multi-currency display, and monthly summary metrics.
5. **Habits Tracker:** Daily habit check-offs, read-time streak computation handling timezone edges, and rolling 12-week activity heatmaps.
6. **Calorie & Fitness Tracker:** Autocomplete and auto-calculation engine for food calories/macros and exercise logs, body metrics tracking, and net energy balance. A food scanner estimates the calories and macros of a portion from a photo (needs a free `GEMINI_API_KEY`); nothing is logged until you confirm.
7. **Islamic Tracker:** Interactive 5 Salah status grid (`onTime`, `jamaah`, `late`, `missed`, `qada`), spiritual vow tracker, Quran progress log, and Morning/Evening Adhkar counters. Prayer times for the chosen city, Hijri dates in the calendar, a round clock with the time left for the current prayer (or until the next one, a setting) and the forbidden prayer times (awqat al-nahy) in red, and prayer notifications that also ask to record each prayer half an hour later (in a desktop browser, while Life OS is open). A random verse or hadith at random times of the day, from the whole Quran (text checked against Quran.com), Sahih al-Bukhari and Sahih Muslim, each with its reference and translator; the texts ship with the app (`client/public/verses`, built by `client/scripts/build-verses.mjs`). The phone apps add home screen widgets.
8. **Study Tracker:** Subject-wise study session logging with extensible subject autocomplete.
9. **Goals Tracker:** Short and long-term goal management linked directly to habit completion progress percentages.
10. **Reports & Data Export:** Weekly reflection reviews and one-click **"Export all my data (JSON)"** full backup export for complete user data ownership.

---

## 🏗️ Architecture & Stack

- **Frontend:** React 19, Vite 8, Tailwind CSS v4 with light and dark design tokens, React Router 7, Recharts, Lucide Icons.
- **Phone apps:** Capacitor 9 projects for Android (`client/android`) and iOS (`client/ios`), built from the same React code.
- **Backend:** Node.js, Express 5, Mongoose 9, JWT Authentication (bcryptjs password hashing).
- **Security:** Helmet HTTP security headers, Express Rate Limiting on auth endpoints, CORS origin restriction, `.env` secret isolation.
- **Database Resilience:** MongoDB Atlas connection with instant pre-checked fallback to `mongodb-memory-server` for offline/restricted environments.

---

## 🚀 Quickstart & Development Setup

### Prerequisites
- Node.js v18+
- npm v9+

### 1. Clone & Install Dependencies
```bash
# Clone the repository
git clone https://github.com/MSabbirHossen/Life-OS.git
cd Life-OS

# Install everything (also installs client/ and server/)
npm install
```

### 2. Configure Environment Variables
Create a `.env` file in the `server/` directory (see `server/.env.example`):
```env
PORT=5050
MONGODB_URI=mongodb+srv://user:pass@cluster0.example.mongodb.net/lifeOsDB
JWT_SECRET=your_super_secret_jwt_key_here
NODE_ENV=development
CLIENT_ORIGIN=http://localhost:3000
GEMINI_API_KEY=optional_key_for_the_food_scanner
```

### 3. Run Development Servers
```bash
# From the repo root: the API on port 5050 and the web app on port 3000
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## 🧪 Running Verification Test Suites

The backend includes automated integration verification test scripts for every milestone:

```bash
cd server

# Run Milestone 2 Tests (Journal & Time Tracker)
node testM2.js

# Run Milestone 3 Tests (Finance Tracker)
node testM3.js

# Run Milestone 4 Tests (Habits & Heatmap)
node testM4.js

# Run Milestone 5 Tests (Health & Autocomplete Math)
node testM5.js

# Run Milestones 6 & 7 Tests (Islamic, Study, Goals, Dashboard, JSON Export)
node testM6M7.js
```

To run a production bundle build test on the frontend:
```bash
cd client
npm run build
```

---

## 🛡️ Security & Production Hardening

- **Auth Rate Limiting:** Restricted to 15 authentication attempts per 15 minutes per IP via `express-rate-limit`.
- **Security Headers:** Configured via `helmet()` middleware (`X-Content-Type-Options`, `Strict-Transport-Security`, `X-Frame-Options`).
- **Secret Isolation:** `.env` files are strictly excluded via `.gitignore`.
- **Database Performance:** `{ userId: 1, date: -1 }` compound indexes enforced across all daily-log models.
- **Data Export:** Complete user data backup exported in standardized JSON format via `GET /api/reports/export/json`.

---

## 📦 Deployment & Rollback Strategy

### Deployment Options
- **Backend:** Host on Render, Railway, or Railway App using `npm start` (`node server.js`). Set environment variables (`MONGODB_URI`, `JWT_SECRET`, `NODE_ENV=production`, `CLIENT_ORIGIN`).
- **Frontend:** Deploy to Vercel, Netlify, or Cloudflare Pages. Set build command `npm run build` and output directory `dist`.

### Database Backups
- Enable automated continuous daily backups on **MongoDB Atlas** (Cluster -> Continuous Backup).
- Manual backup via CLI:
  ```bash
  mongodump --uri="your_mongodb_uri" --out=./backups/$(date +%F)
  ```

### Rollback Strategy
1. **Frontend:** Roll back to the previous deployment commit via Vercel/Netlify dashboard (instant).
2. **Backend:** Re-deploy the previously tagged stable release tag on your server platform.
3. **Database:** Restore a snapshot point-in-time backup via MongoDB Atlas Cloud Restore.

---

## 📄 License
MIT License. Built for single-user personal empowerment.
