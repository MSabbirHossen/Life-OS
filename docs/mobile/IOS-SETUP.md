# Life OS for iOS

The iOS app is the same Capacitor app as Android: the React client in `client/`, inside a native
project in `client/ios/`. Bundle ID `com.msabbirhossen.lifeos`, display name "Life OS", iOS 16 or later.

## Build and run

1. Install Xcode from the App Store, open it once and install the iOS platform it offers.
2. From `client/`, after every change to the web code:

   ```bash
   npm run ios:sync
   ```

3. Open the project, choose a simulator and press Run:

   ```bash
   npm run ios:open
   ```

For a real iPhone, choose your Apple ID team under App target > Signing & Capabilities.
TestFlight and the App Store need a paid Apple Developer account.

## Before sign-in works

The app calls the production API from the origin `capacitor://localhost`. The API must run a version
with the CORS fix (`27395b5`). `life-os-lime-pi.vercel.app` does (checked 2026-12-26). The older
`lifeosserver.vercel.app` still answers this origin with HTTP 500, so the app no longer uses it.

## Google sign-in

Hidden on iOS until it is set up; email sign-in is always shown.

1. In the Google Cloud project of the web client ID, create an OAuth client of type iOS with the bundle ID above.
2. Set `VITE_GOOGLE_IOS_CLIENT_ID` next to `VITE_GOOGLE_CLIENT_ID` in `client/.env.production.local`.
3. Add to `client/ios/App/App/Info.plist`:

   ```xml
   <key>GIDClientID</key>
   <string>ID.apps.googleusercontent.com</string>
   <key>CFBundleURLTypes</key>
   <array>
     <dict>
       <key>CFBundleURLSchemes</key>
       <array>
         <string>com.googleusercontent.apps.ID</string>
       </array>
     </dict>
   </array>
   ```

## Widget

The `LifeWidget` target shows the Hijri date, prayer times and reminders on the Home and Lock Screen. Its small
"Prayer clock" counts down to the next prayer. The app
sends it 30 days of ready-made texts through the app group `group.com.msabbirhossen.lifeos`.
For a real iPhone, choose the same team for the App and LifeWidget targets; Xcode then registers the app group.

## Differences from Android

- Reminders: iOS keeps at most 64 waiting notifications, so the next 50 calendar reminders are scheduled (100 on Android).
  With prayer notifications on, that is 6 days of prayers and 22 calendar reminders (14 days and 100 on Android).
  Opening the app schedules the following days.
- Going back: swipe from the left edge.
- The session token is kept in the Keychain.
