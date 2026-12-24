# Feature Spec: Android Exact Alarm Reliability (`SCHEDULE_EXACT_ALARM`)

## Metadata

- **Feature ID:** `FEAT-011`
- **Status:** `Implemented`
- **Owner:** `Frontend (Android)`
- **Last Updated:** `2026-12-24`
- **Builds On:** `FEAT-006` ([`006-android-local-notification-scheduling.md`](./006-android-local-notification-scheduling.md)), `FEAT-007` ([`007-android-background-push-notification-scheduling.md`](./007-android-background-push-notification-scheduling.md)), `FEAT-008` ([`008-severity-based-notification-cadence.md`](./008-severity-based-notification-cadence.md))
- **Follow-On Roadmap:** `FEAT-012` ([`012-high-priority-notification-escalation.md`](./012-high-priority-notification-escalation.md)), `FEAT-013` ([`013-notification-reliability-and-alarm-future.md`](./013-notification-reliability-and-alarm-future.md))
- **Related Specs:** [`CONSTITUTION.md`](../CONSTITUTION.md), [`STYLE-RULES.md`](../../STYLE-RULES.md)
- **Technical Plan:** [`plans/011-android-exact-alarm-reliability.md`](../../plans/011-android-exact-alarm-reliability.md)

---

## Goal & Non-Goals

### Goal
Fix multi-hour overnight notification delays observed on real Android 12+ devices (e.g., Samsung Galaxy A56 `SM_A566B`, `targetSdk=36`, where 4 scheduled reminders due `23:40–23:50` were delayed by Android Doze until `04:11 AM` — **4h 31m late**) by adding `SCHEDULE_EXACT_ALARM` support and a lightweight in-app Android Settings prompt so `expo-notifications` automatically upgrades from inexact `setAndAllowWhileIdle` to exact `setExactAndAllowWhileIdle`.

### Non-Goals
- No `USE_EXACT_ALARM` permission (Google Play restricts `USE_EXACT_ALARM` strictly to Calendar and Alarm Clock apps; `SCHEDULE_EXACT_ALARM` is user-granted and Play-safe).
- No custom audio/sound escalation or channel changes (deferred to `FEAT-012`).
- No native `AlarmManager.setAlarmClock()`, full-screen alarm UI, Samsung Battery Unrestricted deep-link automation, or backend scheduled FCM push fallback (deferred to `FEAT-013`).
- No new npm dependencies or backend API changes.
- No device contacts access (`READ_CONTACTS` remains prohibited).
- No changes to Web or iOS behavior (strict no-op outside Android).

---

## User Flows

1. **Android 12+ (`API >= 31`) user opens Profile / Settings (or sees a dismissible banner):**
   - The app offers a clear **"Exact Reminder Timing (Alarms & reminders)"** card/action on Android explaining that enabling *Alarms & reminders* prevents Android Doze from delaying reminders overnight.
   - Tapping **"Open Alarm Settings"** opens Android's system `ACTION_REQUEST_SCHEDULE_EXACT_ALARM` screen directly for `package:com.wlodek14a.remindanyonefe` (falling back to `Linking.openSettings()` if the OEM blocks the specific intent).
2. **User enables *Alarms & reminders* and returns to the app:**
   - When the app returns to foreground (`AppState` → `'active'`), the existing reminder sync re-schedules upcoming reminders; `expo-notifications`'s `ExpoSchedulingDelegate.setupAlarm()` now sees `alarmManager.canScheduleExactAlarms() === true` and schedules every alarm via `AlarmManagerCompat.setExactAndAllowWhileIdle(...)` (`windowLength = 0`).
3. **User declines or ignores the prompt:**
   - The app continues functioning normally using inexact `setAndAllowWhileIdle` fallback without crashing or blocking reminder creation/viewing.
4. **Web & iOS:**
   - The Android exact-alarm card/button is never rendered on Web or iOS.

---

## Behavioral Requirements (EARS)

- **`REQ-011-01` (Manifest Permission):** WHILE building for Android, the app SHALL declare `android.permission.SCHEDULE_EXACT_ALARM` in `app.json` (`expo.android.permissions`) and `android/app/src/main/AndroidManifest.xml` without declaring `USE_EXACT_ALARM` or `READ_CONTACTS`.
- **`REQ-011-02` (Exact Alarm Settings Action):** WHILE running on Android (`Platform.OS === 'android'`), WHEN the user taps the exact-alarm settings button, the app SHALL invoke `Linking.sendIntent('android.settings.REQUEST_SCHEDULE_EXACT_ALARM')` (or package-scoped URI intent) and SHALL fall back to `Linking.openSettings()` if the intent fails.
- **`REQ-011-03` (Re-Sync on Foreground Return):** WHILE authenticated on Android, WHEN the user returns to the app (`AppState` transitions to `'active'`) after visiting Android Settings, the app SHALL re-sync upcoming incoming reminders so previously inexact alarms are replaced with exact `setExactAndAllowWhileIdle` alarms.
- **`REQ-011-04` (Graceful Fallback When Denied):** IF the user has not granted `SCHEDULE_EXACT_ALARM`, WHEN scheduling reminders on Android, the app SHALL NOT throw or block the user; `expo-notifications` SHALL continue falling back to `setAndAllowWhileIdle`.
- **`REQ-011-05` (Platform Isolation):** IF `Platform.OS !== 'android'`, WHEN rendering the Profile screen or calling exact-alarm helpers, the app SHALL hide Android-only UI and safely no-op.
- **`REQ-011-06` (EN / PL Localization Parity):** WHEN displaying the exact-alarm settings card/button and helper description, the app SHALL render localized strings from matching keys in `i18n/en.json` and `i18n/pl.json`.

---

## API & Data Contract

- **Backend Endpoints:** None (unchanged).
- **Android Manifest / Expo Config:**
  - `app.json` → `expo.android.permissions`: add `"android.permission.SCHEDULE_EXACT_ALARM"`.
  - `android/app/src/main/AndroidManifest.xml` → `<uses-permission android:name="android.permission.SCHEDULE_EXACT_ALARM"/>`.
- **Native Scheduler Behavior (Zero Custom Native Code):**
  - `expo-notifications@0.32.16` (`ExpoSchedulingDelegate.kt:106`) already checks `alarmManager.canScheduleExactAlarms()` and automatically uses `AlarmManagerCompat.setExactAndAllowWhileIdle` once the permission is declared and granted.

---

## UI, Platform (Web vs Android) & i18n Impact

- **UI / Styling (`STYLE-RULES.md`):**
  - Android-only settings row/card on `app/(tabs)/profile.tsx` styled with existing `colors.panel`, `colors.border`, `radius.panel`, and `#1E6DAC` cobalt accent button (`AppButton`). Works in both Light and Dark themes.
- **Localization (`i18n/en.json`, `i18n/pl.json`):**

| Key | EN (`i18n/en.json`) | PL (`i18n/pl.json`) |
| --- | --- | --- |
| `profile.exactAlarmTitle` | `"Exact Reminder Timing"` | `"Dokładny czas przypomnień"` |
| `profile.exactAlarmDescription` | `"Allow Alarms & reminders so Android doesn't delay notifications while your phone is idle."` | `"Zezwól na Alarmy i przypomnienia, aby Android nie opóźniał powiadomień w trybie uśpienia."` |
| `profile.exactAlarmAction` | `"Open Alarm Settings"` | `"Otwórz ustawienia alarmów"` |

- **Privacy / GDPR:** No new user data collected; no changes needed to `public/privacy/` or `public/delete-account/`.

---

## Verification Checklist

- [ ] `SCHEDULE_EXACT_ALARM` present in `app.json` and `android/app/src/main/AndroidManifest.xml` (no `USE_EXACT_ALARM`, no `READ_CONTACTS`).
- [ ] `profile.exactAlarm*` keys match in `i18n/en.json` and `i18n/pl.json`.
- [ ] On Android emulator/device, tapping **Open Alarm Settings** opens the Android *Alarms & reminders* screen without crashing.
- [ ] After granting *Alarms & reminders* (or via `adb shell appops set com.wlodek14a.remindanyonefe SCHEDULE_EXACT_ALARM allow`), `dumpsys alarm` shows `WL=0` (exact alarm window) instead of `WL=2713833` (~45m inexact window).
- [ ] `npx tsc --noEmit`, `npm run lint`, `node --test utils/__tests__/*.test.ts`, and `npx expo export -c --platform web` pass cleanly.
