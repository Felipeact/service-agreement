# Companion glasses app: bridge contract (SP-6)

The companion is a thin native app (iOS and Android) that hosts the Field Reports web app in a web view and reads a pair of Meta
glasses' **camera** through Meta's Wearables Device Access Toolkit (DAT, `com.meta.wearable:mwdat-core` and `mwdat-camera` on Maven
Central; Swift package on iOS). Sign-in, drafts, report rules and saving stay in the web app. The glasses' **microphone** reaches the
page as a Bluetooth headset (SP-5): DAT's own audio stream and standalone high-resolution capture are experimental and not allowed in
published apps (checked 2026-12-18).

Web side: [companion.ts](../../web/domain/technical-reports/companion.ts) (pure: messages, validation, words),
[companion-bridge.ts](../../web/lib/companion-bridge.ts) (browser adapter), [use-companion.ts](../../web/lib/use-companion.ts) (hook).

## Transport

- **Page to app:** the app puts a port on `window` before the page's scripts run.
  - Android: `webView.addJavascriptInterface(bridge, "ServicePactsCompanion")` with `@JavascriptInterface fun postMessage(json: String)`.
  - iOS: `WKUserContentController.add(handler, name: "servicePacts")`, so the page calls `window.webkit.messageHandlers.servicePacts.postMessage(json)`.
- **App to page:** `window.dispatchEvent(new CustomEvent("sp-companion", { detail: json }))` through `evaluateJavascript` (Android) or
  `evaluateJavaScript` (iOS). `detail` is a JSON string.
- Every message is a JSON object with `v: 1` and `type`. The page drops anything that does not validate.
- The web view only loads the Service Pacts origin; the app must not expose the port to other origins.

## Messages

Page to app:

| type | fields | meaning |
|------|--------|---------|
| `hello` | | the page is ready; answer with `hello` and the current `state` |
| `connect` | | open DAT registration in the Meta AI app, or reconnect |
| `capture` | `id` (1 to 64 letters, digits, `-`), `purpose` `photo` or `nameplate` | take one photo; answer with `photo` or `error` of the same `id` |

App to page:

| type | fields | meaning |
|------|--------|---------|
| `hello` | `platform` `ios` or `android`, `app`, `version` | the app is there |
| `state` | `glasses` `connected`, `disconnected` or `unregistered`; `deviceName` | send on every change |
| `photo` | `id` (or none for a photo taken on the glasses' button or by voice), `mime` `image/jpeg`, `data` base64 (at most 12,000,000 characters), `width`, `height` | the photo |
| `error` | `id`, `code` `not-connected`, `permission-denied`, `busy`, `timeout` or `failed`, `message` | a capture failed |

The page waits 20 s for a photo. It re-encodes every photo before upload, so location data is dropped as for phone photos.

## Native apps

Written 2026-12-18 in [companion/](../../companion/README.md) (Android: Kotlin, DAT 1.2.0; iOS: SwiftUI, XcodeGen). Not compiled yet:
the cloud environment cannot build Android or iOS, so the first build is on Felipe's machine. Before release: a Meta verified developer
account (`APPLICATION_ID`, `CLIENT_TOKEN`; `0` in Developer Mode), real Ray-Ban Meta glasses, App Store, Play and Meta review.

## Not used yet

- `nameplate` from the assistant, and photos taken on the glasses alone (`photo` without `id`): the bridge receives them, no screen
  uses them yet. The iOS app ignores unrequested photos.
