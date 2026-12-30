# Android beta: build and install

How to build the Life OS Android beta and install it on the Redmi Note 11 Pro.

- **App ID:** `com.msabbirhossen.lifeos`
- **Name:** Life OS
- **Version:** 1.3 (versionCode 4)
- **Minimum Android version:** 8.0

> **Status (2026-12-28):** debug and signed release builds work on the build Mac (the signed one was tested with a
> throwaway key). The real release key has not been created yet, so the first
> published version, `v1.0-beta.1`, is a debug build the owner approved as a test version (2026-12-29).
> `v1.1-beta.1` (2026-12-30) is one too, signed with the same debug key, so it updates 1.0 without uninstalling it.
> So are `v1.2-beta.1` (2026-12-30) and `v1.3-beta.1` (2026-12-31).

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

## 6. Signed release build (owner only)

### Once: create the key

Only you should do this. `keytool` asks for a password; choose a long one and save it in your password manager.

```sh
mkdir -p ~/keys
/opt/homebrew/opt/openjdk@21/bin/keytool -genkeypair -v -keystore ~/keys/lifeos-upload.jks -alias lifeos -keyalg RSA -keysize 4096 -validity 10000
cp client/android/keystore.properties.example client/android/keystore.properties
```

Fill in `client/android/keystore.properties`: the full path of the key (`~` does not work) and the password, which is
the same for `storePassword` and `keyPassword`.

- **Back up `lifeos-upload.jks` and its password somewhere other than this Mac.** Without them you can never update
  the app: everyone would have to uninstall it and install a new one.
- Never commit either file. `*.jks`, `*.keystore` and `keystore.properties` are gitignored, and a unit test checks that.

### Once: allow Google sign-in for this key

Google sign-in on Android checks which key signed the app. Print the key's SHA-1:

```sh
/opt/homebrew/opt/openjdk@21/bin/keytool -list -v -keystore ~/keys/lifeos-upload.jks -alias lifeos
```

In Google Cloud Console, in the same project as the web client ID, create an OAuth client of type **Android** with the
package name `com.msabbirhossen.lifeos` and that SHA-1. The app keeps using the web client ID. Email sign-in works without this.

### Every release

From `client/`:

```sh
npm run build && npx cap sync android
cd android
JAVA_HOME=/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home ANDROID_HOME=~/Library/Android/sdk ./gradlew assembleRelease
cp app/build/outputs/apk/release/app-release.apk ~/Desktop/life-os.apk
```

If the output is `app-release-unsigned.apk`, `keystore.properties` is missing. If the build says it "has no …", a value is empty.

Release builds are shrunk by R8, which debug builds are not, so install the release APK on a phone and run the checks in
section 4 before publishing. A phone that has the debug app needs it uninstalled first (section 3, "Updating").

## 7. Publish it for download (owner only)

The website's **Get the app** page (`/download`) and the README link to the newest GitHub release:
`https://github.com/MSabbirHossen/Life-OS/releases/latest/download/life-os.apk`

1. Raise `versionCode` and `versionName` in `client/android/app/build.gradle`.
2. Build the signed APK and check it on a phone (section 6). Don't publish the debug APK: anyone with a phone
   and a cable can inspect it, and moving to the upload key later forces everyone to uninstall first.
3. From the folder that has `life-os.apk` (that exact name), attach it to a normal release (not a draft or pre-release):

   ```sh
   zip life-os.zip life-os.apk
   gh release create v1.0 life-os.apk life-os.zip --repo MSabbirHossen/Life-OS --title "Life OS 1.0" --notes "First Android release"
   ```

The page asks GitHub for the newest release, so the button, version and size appear without a new deployment.
Until then it says the Android app is not out yet. Every later release needs both files too, or the links stop working.
A tag with `beta` in it shows the "test version" note on the page; for the final app use a tag without it, and remove the
test version note from the README.
