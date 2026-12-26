# Android beta: build and install

How to build the Life OS Android beta and install it on the Redmi Note 11 Pro.

- **App ID:** `com.msabbirhossen.lifeos`
- **Name:** Life OS
- **Version:** 1.0 (versionCode 1)
- **Minimum Android version:** 8.0

> **Status (2026-12-15):** these steps have **not been run yet**. No JDK or Android SDK is installed on the build Mac, so no APK has been built and nothing has been tested on a device. Every command below comes from the project configuration, not from a completed run.

## 1. Before you build

| Requirement | Why | How to check |
|---|---|---|
| JDK 21, Android SDK 37, platform-tools | Gradle build and `adb` | `ANDROID-ENVIRONMENT-SETUP.md`, section 3 |
| CORS fix (`fix/cors-capacitor-origins`) deployed to the production API | The app's WebView origin is `https://localhost`. Without the fix, every API request is rejected, so sign-in fails. | The status doc says it is deployed |
| S1 authentication hotfix deployed | Do not hand out a client for a server with a known account-takeover issue | The status doc says it is deployed |
| USB debugging and **Install via USB** on the phone | Needed for `adb install` on MIUI / HyperOS | `adb devices` lists the phone as `device` |

The app always talks to `https://life-os-lime-pi.vercel.app/api`. A non-HTTPS API override is ignored in release builds. The APK contains no secrets.

## 2. Build the debug APK

From the repository root:

```sh
cd client
npm ci                      # first time, or after dependency changes
npm test                    # unit tests, including the Android config checks
npm run build               # web build into client/dist
npx cap sync android        # copy dist and plugin config into the Android project
cd android
./gradlew assembleDebug
```

Output: `client/android/app/build/outputs/apk/debug/app-debug.apk`

Check that the file exists and record its size:

```sh
ls -lh app/build/outputs/apk/debug/app-debug.apk
```

The debug APK is signed with this Mac's automatic debug key (`~/.android/debug.keystore`). It is fine for the beta on your own phone, but don't publish it.

## 3. Install on the Redmi Note 11 Pro

### Option A: USB (recommended)

```sh
adb devices                                       # phone listed as "device"
adb install -r app/build/outputs/apk/debug/app-debug.apk
```

- `-r` updates an existing install and keeps its data.
- If MIUI shows a confirmation dialog on the phone, accept it.
- `INSTALL_FAILED_USER_RESTRICTED` means **Install via USB** is off (see `ANDROID-ENVIRONMENT-SETUP.md`, section 4).

### Option B: copy the file

1. Copy `app-debug.apk` to the phone (USB file transfer, or a private cloud folder you control).
2. Open it in the phone's **File Manager**.
3. When MIUI asks, allow **Install unknown apps** for File Manager, then tap **Install**.
4. MIUI may run a security scan and warn that the app is from an unknown source. That is expected for a self-built beta.

### Updating

Build again and run `adb install -r …`. The session stays signed in.

If an update is ever signed with a **different key** (for example when moving from debug to a release key), Android refuses it. Uninstall first (`adb uninstall com.msabbirhossen.lifeos`) and sign in again.

## 4. First-run checks on the phone

Do these checks on the real Redmi, then record the results in `DECEMBER-31-EXECUTION-STATUS.md` with the date and the Android version (`adb shell getprop ro.build.version.release`).

| # | Check | Expected |
|---|---|---|
| 1 | Launcher icon | Life OS mark on dark slate, not the Capacitor logo; label "Life OS" |
| 2 | Cold start | Splash with the Life OS mark, then the app within about 4 s at most |
| 3 | Sign-in screen | Email and password only; no Google button |
| 4 | Sign in with email | Dashboard opens; the header sits below the status bar |
| 5 | Close the app fully and reopen | Still signed in (the session is restored from secure storage) |
| 6 | Bottom tabs | Home, Habits, Journal, Study and Finance open; the active tab is highlighted; the tab bar sits above the gesture bar |
| 7 | Header menu button | The drawer opens with every module; it doesn't overlap the status bar |
| 8 | Back button / gesture | Closes an open drawer or dialog first, then goes back; on Home it sends the app to the background |
| 9 | Keyboard | In a Journal entry, the keyboard doesn't cover the field and the tab bar hides while typing |
| 10 | Airplane mode | The "You're offline" banner appears; a failed load shows "Couldn't load the latest data" with Retry |
| 11 | Light and dark theme (Settings) | Status bar icons stay readable in both |
| 12 | Create, edit and delete a habit, a journal entry, a study session and a transaction | Each saves and appears after a refresh |
| 13 | Sign out, then reopen the app | Opens signed out |
| 14 | Settings → Apps → Life OS → Storage | Nothing to back up: backup is disabled (`allowBackup=false` and data extraction rules) |

## 5. Debugging on the device

- Chrome on the Mac: open `chrome://inspect`, then **Life OS** under the phone, then **inspect**. WebView debugging is on in debug builds only.
- Logs: `adb logcat | grep -iE "Capacitor|chromium|lifeos"`

## 6. Release build (later, owner only)

A signed release build needs an upload key that **you** create and keep:

```sh
keytool -genkeypair -v -keystore ~/keys/lifeos-upload.jks -alias lifeos \
  -keyalg RSA -keysize 4096 -validity 10000
```

Keep the keystore and its passwords out of the repository. `*.jks`, `*.keystore` and `keystore.properties` are gitignored, and a unit test checks that they stay ignored. Release signing configuration will be added when it's needed. It is not part of the debug beta.
