# Android environment setup

What this Mac needs to build and install the Life OS Android beta, and how to check it. The versions come from the installed Capacitor 9.2.0 Android template (`client/node_modules/@capacitor/cli/assets/android-template.tar.gz`), not from memory.

Last checked: 2026-12-15 (Asia/Riyadh).

## 1. Required versions

| Component | Required | On this Mac (2026-12-15) |
|---|---|---|
| Node.js | 24 or later (Capacitor 9 CLI) | 24.22.3: OK |
| npm | bundled with Node | 11.19.1: OK |
| JDK | 21 (template uses `JavaVersion.VERSION_21`) | **Missing** |
| Android Studio | a current stable release that supports AGP 9.4 | **Missing** |
| Android SDK Platform | API 37 (`compileSdkVersion` and `targetSdkVersion`) | **Missing** |
| Android SDK Build-Tools | the version Android Studio proposes for API 37 | **Missing** |
| Android SDK Platform-Tools | latest (provides `adb`) | **Missing** |
| Gradle | 9.8.2, downloaded by the wrapper | (automatic) |
| Android Gradle Plugin | 9.4.1, set by the template | (automatic) |
| Minimum device Android version | 8.0 (API 26, `minSdkVersion`) | Redmi Note 11 Pro: check with `adb` (section 4) |

You don't need to install Gradle yourself. The project's Gradle wrapper downloads it on the first build.

## 2. Install (owner action)

This step is for you to do. It downloads several gigabytes, and you must accept the Android SDK licences yourself.

1. **JDK 21.** Pick one:
   - `brew install --cask temurin@21`
   - or use the JDK that ships with Android Studio (see step 3).
2. **Android Studio.** Run `brew install --cask android-studio`, or download it from developer.android.com/studio.
3. Open Android Studio and finish the setup wizard (Standard). Then go to **Settings → Languages & Frameworks → Android SDK**:
   - On **SDK Platforms**, tick **Android API 37**.
   - On **SDK Tools**, tick **Android SDK Build-Tools**, **Android SDK Platform-Tools** and **Android SDK Command-line Tools (latest)**.
   - Apply, and accept the licences.
4. **Shell environment.** Add these lines to `~/.zshrc`, then open a new terminal:
   ```sh
   export ANDROID_HOME="$HOME/Library/Android/sdk"
   export PATH="$ANDROID_HOME/platform-tools:$ANDROID_HOME/cmdline-tools/latest/bin:$PATH"
   # Only if you use Android Studio's bundled JDK instead of Temurin:
   # export JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home"
   ```

## 3. Verify

Each of these commands should print a version, not "command not found":

```sh
java -version            # must report 21
echo "$ANDROID_HOME"     # /Users/<you>/Library/Android/sdk
adb version
sdkmanager --list_installed | grep -E "platforms;android-37|build-tools|platform-tools"
```

## 4. Prepare the Redmi Note 11 Pro (owner action)

1. Go to **Settings → About phone** and tap **MIUI version** (or **OS version**) seven times to enable Developer options.
2. Go to **Settings → Additional settings → Developer options** and turn on:
   - **USB debugging**.
   - **Install via USB**. MIUI requires this before `adb install` works. It may ask you to sign in to a Mi account and insert a SIM card.
3. Connect the phone by USB and accept the "Allow USB debugging" prompt on the phone.
4. Check the connection:
   ```sh
   adb devices                                   # the phone is listed as "device", not "unauthorized"
   adb shell getprop ro.build.version.release    # Android version (must be 8.0 or later)
   adb shell getprop ro.product.model
   ```

## 5. What happens after setup

When the toolchain is installed and you have confirmed the app ID, the project steps are:

```sh
cd client
npm run build
npx cap add android        # one time only: creates client/android/
npx cap sync android
cd android && ./gradlew assembleDebug
adb install -r app/build/outputs/apk/debug/app-debug.apk
```

Native settings to apply when `client/android/` is created:
- Set `android:allowBackup="false"`. The template sets it to `true`. A session restored from a backup could not be decrypted on a new device anyway; the app treats that as being logged out.
- Use the `https` Android scheme, so the app's WebView origin is `https://localhost`, which the server's CORS fix allows.
- Add only the Internet permission. Capacitor adds it by default.

## 6. Troubleshooting

| Symptom | Likely cause |
|---|---|
| `Unsupported class file major version` or a Gradle JDK error | `JAVA_HOME` does not point to JDK 21 |
| `SDK location not found` | `ANDROID_HOME` is not set, or `client/android/local.properties` is missing |
| `adb devices` shows `unauthorized` | Accept the prompt on the phone; if it doesn't appear, revoke USB debugging authorisations and reconnect |
| `INSTALL_FAILED_USER_RESTRICTED` on Redmi | **Install via USB** is off (section 4) |
| The app opens but every request fails | The production API has not yet deployed the CORS fix for `https://localhost` |
