# HiMeet native applications

This directory contains the Capacitor application shell for Android and iOS.

- Permanent application ID: `online.himeet.app`.
- The app bundles the same static Next.js export used by HiMeet Pages from `chess-bet/web/out`; it does not switch the website to remote WebView loading.
- The existing authenticated Diary API remains the source of truth for alarm records. Native alarms are a local delivery mechanism, not a second account/database system.
- Android native bridge source is in `native/android/`: exact `AlarmManager.setAlarmClock`, alarm notification channel, exact-alarm and notification permission checks, plus schedule restoration after `BOOT_COMPLETED`, package replacement, and exact-alarm permission grant.
- iOS native bridge source is in `native/ios/`: AlarmKit on iOS 26+ after explicit authorization; local-notification fallback on earlier supported iOS versions or when AlarmKit authorization is unavailable. AlarmKit authorization and fallback status must be reported to the user.
- Native scheduling must be updated after authenticated alarm list load, create, delete, and account change. Store only the minimum alarm payload locally; never store the user's bearer token in native alarm storage.
- The web/PWA push path remains available as a fallback and is not removed.

## Build

Run `npm install` in this directory, then `npm run build:web`. The web build must receive the same public `NEXT_PUBLIC_*` environment values as the Pages workflow. Then generate the platform projects once with `npm run cap:add:android` and `npm run cap:add:ios`, and run `npm run cap:sync`.

Android builds require Android Studio/SDK. iOS builds require macOS, Xcode, and an Apple Developer account for device distribution. AlarmKit requires `NSAlarmKitUsageDescription` and explicit user authorization; verify the current Apple signing/capability requirements for the actual App ID before distribution.

## Native source integration

The platform source files are currently maintained as templates because generated `android/` and `ios/` Xcode projects are not checked in yet.

- Android: copy `native/android/*.kt` into the matching package directory under `android/app/src/main/java/online/himeet/app/alarms/`; merge `AndroidManifest.snippet.xml`; apply `MainActivity.kt.snippet` to the generated `MainActivity`.
- iOS: add `native/ios/DiaryAlarmsPlugin.swift` to the app target; merge `InfoPlist.snippet.xml` into the app Info.plist; apply `Registration.swift.snippet` to the generated Capacitor bridge view controller.
- The web diary bridge is in `chess-bet/web/lib/diaryNativeAlarms.ts` and syncs only authenticated alarm metadata; it never stores the bearer token natively.

This branch has not yet been built with Android SDK/Xcode or tested on physical devices. Do not treat the source templates as a distributable mobile app. Do not switch the existing production web app to remote WebView loading, change its static-export configuration, or alter the current Pages deployment workflow.
