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

The native bridge is packaged as a local Capacitor plugin in `plugins/diary-alarms/`; its package metadata lets `npx cap sync` discover and register the Android and iOS implementations automatically.

- Android Kotlin plugin, alarm receiver, reboot/permission restore receiver and manifest permissions are included in the plugin package.
- iOS AlarmKit/local-notification plugin and podspec are included in the plugin package. `cap:add:ios` and `cap:sync` automatically add `NSAlarmKitUsageDescription` to the generated app Info.plist.
- The web diary bridge is in `chess-bet/web/lib/diaryNativeAlarms.ts` and syncs only authenticated alarm metadata; it never stores the bearer token natively.

The PR workflow .github/workflows/native-mobile.yml generates and compiles Android and iOS simulator projects. Generated platform projects still require successful CI and physical-device tests before this is a distributable mobile app. Do not switch the existing production web app to remote WebView loading, change its static-export configuration, or alter the current Pages deployment workflow.
