# Service Pacts Glasses (SP-6)

A thin native app for iOS and Android that opens the Field Reports web app and lets it use a pair of **Meta glasses' camera**
(Ray-Ban Meta, Oakley Meta) through Meta's **Wearables Device Access Toolkit** (DAT). Everything else (sign-in, drafts, report rules,
saving) stays in the web app. The page and the app talk through the bridge in [docs/companion/bridge.md](../docs/companion/bridge.md).

- **Photos:** inside the app a unit's photos show **Take with glasses**. The page asks, the app takes one photo with the camera
  stream's in-stream capture, re-encodes it as JPEG (no metadata) and hands it back; the page re-encodes it again before upload.
- **Microphone:** not through DAT. DAT's audio stream is experimental and not allowed in published apps, so the glasses work as a
  Bluetooth headset, as in the web app (SP-5).
- **Status:** the page shows whether the glasses are registered and connected, and **Connect glasses** starts Meta AI registration
  or the camera permission.

> **Not compiled yet.** This code was written in a cloud environment that cannot build Android (Google's Maven host is blocked) or
> iOS (needs a Mac). The Android toolkit calls were checked against the `mwdat-core` and `mwdat-camera` 1.2.0 class files from Maven
> Central; the iOS calls follow Meta's iOS docs and sample, so a name may differ in the package version Xcode resolves. Expect a
> short fix round on first build; compare with Meta's CameraAccess sample when a toolkit name does not resolve.

## Before you start

1. A Meta AI app on the phone, signed in, with the glasses paired.
2. **Developer Mode** for testing: in the Meta AI app, enable Developer Mode for the glasses (Meta's DAT "getting started" guide).
   In Developer Mode the app ID and client token are `0`, which is the default here.
3. For release: a Meta **verified developer account** in the Wearables Developer Center, an app entry there (gives `APPLICATION_ID`
   and `CLIENT_TOKEN`), Meta's app review, then App Store and Play review. Read Meta's Wearables acceptable use policy first.

## Android (Android Studio)

1. Open `companion/android` in Android Studio (Ladybug or newer). It downloads Gradle 8.11.1, the Android plugin and DAT 1.2.0 from
   Maven Central.
2. Optional `companion/android/local.properties` (not committed):
   ```
   servicepacts.webUrl=https://servicepacts.com/technical-reports
   mwdat.applicationId=0
   mwdat.clientToken=0
   ```
   For a local web app on the same Wi-Fi, use your computer's https address; the app only talks to that one origin.
3. Run on an Android 10+ phone (not an emulator: the glasses pair over Bluetooth). Sign in, open a draft, then **Connect glasses**
   on a unit's photos. The Meta AI app opens to approve, then returns to the app (`servicepactsglasses://`).
4. Files: `MainActivity.kt` (web view, the `ServicePactsCompanion` port limited to the web origin through `addWebMessageListener`,
   microphone and file picker for the page), `GlassesController.kt` (DAT registration, status, session, camera, photo),
   `Bridge.kt` (messages).

## iOS (Xcode)

1. On a Mac: `brew install xcodegen`, then in `companion/ios` run `xcodegen` and open `ServicePactsGlasses.xcodeproj`.
2. Pick your team under Signing (it also fills `TeamID` for DAT). The Swift package `meta-wearables-dat-ios` resolves from GitHub;
   set its version to the one matching Android if Xcode picks another.
3. For a different web address or Meta keys, change `SERVICEPACTS_WEB_URL`, `MWDAT_APP_ID` and `MWDAT_CLIENT_TOKEN` in the target's
   build settings (or in `project.yml` and run `xcodegen` again).
4. Run on an iPhone (iOS 17+). Same test as Android. The Meta AI app returns through `servicepactsglasses://`.
5. Files: `App.swift` (DAT setup, callback URL), `WebContainer.swift` (web view, `servicePacts` message handler limited to the web
   origin, microphone and camera allowed for the page), `GlassesController.swift` (DAT), `Bridge.swift` (messages).

## What to check on first run

- Connect glasses: registration in Meta AI, back to the app, status turns to "connected".
- Take with glasses on a unit: camera permission once in Meta AI, then the photo appears on the unit. Time from tap to photo.
- Turn the glasses off: status turns to "not connected" and Take with glasses is disabled.
- The hands-free assistant still hears you through the glasses' microphone (Bluetooth) inside the app.
- Photo quality at the default stream setting; for nameplates the app sends at most 1600 px on the long side, other photos 2560 px.
