# HiMeet native applications

This directory contains the Capacitor application shell for Android and iOS.

- Permanent application ID: `online.himeet.app`.
- The app bundles the same static Next.js export used by HiMeet Pages from `chess-bet/web/out`; it does not switch the website to remote WebView loading.
- The existing authenticated Diary API remains the source of truth for alarm records. Native alarms are a local delivery mechanism, not a second account/database system.
- Android implementation target: exact user-facing alarms through Android AlarmManager, with persisted schedule restoration after `BOOT_COMPLETED` and package replacement.
- iOS implementation target: AlarmKit on iOS 26+ after explicit authorization; local notification fallback on earlier supported iOS versions. AlarmKit availability and authorization must be reported to the user rather than silently claiming an alarm is scheduled.
- Native scheduling must be updated after authenticated alarm list load, create, delete, and account change. Store only the minimum alarm payload locally; never store the user's bearer token in native alarm storage.
- The web/PWA push path remains available as a fallback and is not removed.

## Build

Run `npm install` in this directory, then `npm run build:web`. The web build must receive the same public `NEXT_PUBLIC_*` environment values as the Pages workflow. Then generate the platform projects once with `npm run cap:add:android` and `npm run cap:add:ios`, and run `npm run cap:sync`.

Android builds require Android Studio/SDK. iOS builds require macOS, Xcode, and an Apple Developer account for device distribution. The iOS AlarmKit capability/entitlement must be enabled and verified in the Apple Developer account before claiming full alarm behavior.

Platform project generation and native alarm implementation are intentionally separate steps: do not switch the existing production web app to Capacitor, change its static-export configuration, or alter the current Pages workflow as part of this scaffold.
