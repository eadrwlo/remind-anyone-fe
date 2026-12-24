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
Fix multi-hour overnight notification delays observed on real Android 12+ devices (e.g., Samsung Galaxy A56 `SM_A566B`, `targetSdk=36`, where 4 scheduled reminders due `23:40–23:50` were delayed by Android Doze until `04:11 AM` — **4h 31m late**) by:
1. Declaring `SCHEDULE_EXACT_ALARM` so `expo-notifications` automatically upgrades from inexact `setAndAllowWhileIdle` to exact `setExactAndAllowWhileIdle`.
2. Proactively showing a branded **first-startup in-app prompt modal** on Android 12+ (right after notification permission is granted) so users immediately discover and enable *Alarms & reminders* without having to hunt inside Profile settings.
3. Keeping the **Profile → Exact Reminder Timing** card as a permanent fallback if the user dismisses the first-startup prompt.

### Non-Goals
- No `USE_EXACT_ALARM` permission (Google Play restricts `USE_EXACT_ALARM` strictly to Calendar and Alarm Clock apps; `SCHEDULE_EXACT_ALARM` is user-granted and Play-safe).
- No custom audio/sound escalation or channel changes (deferred to `FEAT-012`).
- No native `AlarmManager.setAlarmClock()`, full-screen alarm UI, Samsung Battery Unrestricted deep-link automation, or backend scheduled FCM push fallback (deferred to `FEAT-013`).
- No new npm dependencies or backend API changes.
- No device contacts access (`READ_CONTACTS` remains prohibited).
- No changes to Web or iOS behavior (strict no-op outside Android).

---

## User Flows

1. **First Authenticated Startup on Android 12+ (`API >= 31`):**
   - User signs in and enters `(tabs)`.
   - `registerForPushNotificationsAsync()` completes (including the OS `POST_NOTIFICATIONS` permission dialog if needed).
   - If `POST_NOTIFICATIONS` is `'granted'` AND storage key `'exact_alarm_prompted_v1'` is not `'1'`, the app displays `ExactAlarmPromptModal` (`testID="exact-alarm-modal"`) with:
     - **Primary button:** `"Open Alarm Settings"` (`testID="exact-alarm-modal-open"`) → saves `'exact_alarm_prompted_v1' = '1'`, closes modal, and opens Android's `ACTION_REQUEST_SCHEDULE_EXACT_ALARM` settings screen (fallback: `Linking.openSettings()`).
     - **Secondary button:** `"Not now"` (`testID="exact-alarm-modal-dismiss"`) → saves `'exact_alarm_prompted_v1' = '1'` and closes modal.
2. **Subsequent App Launches:**
   - Because `'exact_alarm_prompted_v1'` is `'1'`, the modal does **not** reappear on future restarts.
3. **Profile Fallback (`app/(tabs)/profile.tsx`):**
   - On Android, the **Exact Reminder Timing** card (`testID="profile-exact-alarm-card"`) remains permanently accessible in Profile with **"Open Alarm Settings"** (`testID="profile-exact-alarm-settings"`).
4. **User Enables *Alarms & reminders* and Returns to App:**
   - When `AppState` returns to `'active'`, the existing reminder sync re-schedules upcoming incoming reminders; `expo-notifications`'s `ExpoSchedulingDelegate.setupAlarm()` sees `alarmManager.canScheduleExactAlarms() === true` and schedules exact alarms via `AlarmManagerCompat.setExactAndAllowWhileIdle(...)` (`WL=0`).
5. **Notification Permission Denied / Declined Exact Alarm / Non-Android:**
   - If `POST_NOTIFICATIONS` is denied, the exact-alarm modal is skipped.
   - If the user declines *Alarms & reminders*, the app continues working with inexact `setAndAllowWhileIdle` without crashing.
   - On Web and iOS, neither the modal nor the Profile card is ever rendered.

---

## Behavioral Requirements (EARS)

- **`REQ-011-01` (Manifest Permission):** WHILE building for Android, the app SHALL declare `android.permission.SCHEDULE_EXACT_ALARM` in `app.json` (`expo.android.permissions`) and `android/app/src/main/AndroidManifest.xml` without declaring `USE_EXACT_ALARM` or `READ_CONTACTS`.
- **`REQ-011-02` (Exact Alarm Settings Action):** WHILE running on Android (`Platform.OS === 'android'`), WHEN the user taps **"Open Alarm Settings"** (in either the first-startup modal or the Profile card), the app SHALL invoke `Linking.sendIntent('android.settings.REQUEST_SCHEDULE_EXACT_ALARM')` and SHALL fall back to `Linking.openSettings()` if the intent fails.
- **`REQ-011-03` (Re-Sync on Foreground Return):** WHILE authenticated on Android, WHEN the user returns to the app (`AppState` transitions to `'active'`) after visiting Android Settings, the app SHALL re-sync upcoming incoming reminders so previously inexact alarms are replaced with exact `setExactAndAllowWhileIdle` alarms (`WL=0`).
- **`REQ-011-04` (Graceful Fallback When Denied):** IF the user has not granted `SCHEDULE_EXACT_ALARM`, WHEN scheduling reminders on Android, the app SHALL NOT throw or block the user; `expo-notifications` SHALL continue falling back to `setAndAllowWhileIdle`.
- **`REQ-011-05` (Platform Isolation):** IF `Platform.OS !== 'android'`, WHEN rendering the root layout, Profile screen, or calling exact-alarm helpers, the app SHALL hide Android-only UI and safely no-op.
- **`REQ-011-06` (EN / PL Localization Parity):** WHEN displaying the first-startup modal and Profile exact-alarm card, the app SHALL render localized strings from matching keys in `i18n/en.json` and `i18n/pl.json`.
- **`REQ-011-07` (First-Startup Prompt Modal):** WHILE authenticated on Android 12+ (`Platform.OS === 'android' && Number(Platform.Version) >= 31`), IF `POST_NOTIFICATIONS` permission status is `'granted'` AND storage key `'exact_alarm_prompted_v1'` is not `'1'`, WHEN `registerForPushNotificationsAsync()` completes, the app SHALL display `ExactAlarmPromptModal` (`testID="exact-alarm-modal"`) with **"Open Alarm Settings"** and **"Not now"** buttons.
- **`REQ-011-08` (Once-Per-Install Persistence):** WHEN the user taps **"Open Alarm Settings"**, taps **"Not now"**, or dismisses `ExactAlarmPromptModal` via Android hardware back, the app SHALL persist `'exact_alarm_prompted_v1' = '1'` via `utils/storage.ts` and SHALL NOT show the modal again on subsequent app launches.
- **`REQ-011-09` (Native Exact Alarm Status Check):** WHILE running on Android 12+, the app SHALL read `AlarmManager.canScheduleExactAlarms()` via `ExactAlarmModule` (`canScheduleExactAlarmsAsync()`), SHALL skip `ExactAlarmPromptModal` if already granted, and SHALL display a live **Enabled / Disabled** status badge (`testID="profile-exact-alarm-status"`) on the Profile Exact Reminder Timing card that refreshes on `AppState` `'active'`.

---

## API & Data Contract

- **Backend Endpoints:** None (unchanged).
- **Local Storage (`utils/storage.ts`):**
  - Key: `'exact_alarm_prompted_v1'` — value `'1'` once the user has seen and acted on or dismissed the first-startup prompt modal.
- **Android Manifest / Expo Config:**
  - `app.json` → `expo.android.permissions`: `["android.permission.SCHEDULE_EXACT_ALARM"]`.
  - `android/app/src/main/AndroidManifest.xml` → `<uses-permission android:name="android.permission.SCHEDULE_EXACT_ALARM"/>`.
- **Native Scheduler Behavior (Zero Custom Native Code):**
  - `expo-notifications@0.32.16` (`ExpoSchedulingDelegate.kt:106`) checks `alarmManager.canScheduleExactAlarms()` and automatically uses `AlarmManagerCompat.setExactAndAllowWhileIdle` once the permission is declared and granted.

---

## UI, Platform (Web vs Android) & i18n Impact

- **UI / Styling (`STYLE-RULES.md`):**
  - **First-startup modal (`components/exact-alarm-prompt-modal.tsx`):** Themed `Modal` matching `ProfilePhotoSheet` (`colors.panel`, `colors.border`, `radius.card`, `#1E6DAC` cobalt accent icon & primary `AppButton`, secondary `"Not now"` button). Works in both Light and Dark themes.
  - **Profile fallback card (`app/(tabs)/profile.tsx`):** Android-only card between Theme/Style and Sign Out.
- **Localization (`i18n/en.json`, `i18n/pl.json`):**

| Key | EN (`i18n/en.json`) | PL (`i18n/pl.json`) |
| --- | --- | --- |
| `profile.exactAlarmTitle` | `"Exact Reminder Timing"` | `"Dokładny czas przypomnień"` |
| `profile.exactAlarmDescription` | `"Allow Alarms & reminders so Android doesn't delay notifications while your phone is idle."` | `"Zezwól na Alarmy i przypomnienia, aby Android nie opóźniał powiadomień w trybie uśpienia."` |
| `profile.exactAlarmAction` | `"Open Alarm Settings"` | `"Otwórz ustawienia alarmów"` |
| `profile.exactAlarmNotNow` | `"Not now"` | `"Nie teraz"` |
| `profile.exactAlarmEnabled` | `"Enabled"` | `"Włączone"` |
| `profile.exactAlarmDisabled` | `"Disabled"` | `"Wyłączone"` |

- **Privacy / GDPR:** No new user data collected; no changes needed to `public/privacy/` or `public/delete-account/`.

---

## Verification Checklist

- [x] `SCHEDULE_EXACT_ALARM` present in `app.json` and `android/app/src/main/AndroidManifest.xml` (no `USE_EXACT_ALARM`, no `READ_CONTACTS`).
- [x] All 6 `profile.exactAlarm*` keys match in `i18n/en.json` and `i18n/pl.json`.
- [ ] **E2E (`make test-e2e-exact-alarm` / `e2e/tests/011-exact-alarm-prompt.e2e.ts`):**
  - `TC-11-01`: Fresh install + login shows `exact-alarm-modal`; tapping `exact-alarm-modal-dismiss` closes it cleanly.
  - `TC-11-02`: App relaunch does NOT show `exact-alarm-modal` again; Profile fallback card is visible and tapping `profile-exact-alarm-settings` opens Android Settings (`com.android.settings`).
  - `TC-11-03`: Granting `SCHEDULE_EXACT_ALARM` via `appops` and scheduling a future reminder produces an exact alarm (`WL=0`) in `dumpsys alarm`.
- [ ] Existing `e2e/flows/login-dev.yaml` cleanly handles the first-startup modal so `006-local-notifications.e2e.ts` and `007-background-notifications.e2e.ts` remain green.
- [x] `npx tsc --noEmit`, `npm run lint`, `node --test utils/__tests__/*.test.ts`, and `npx expo export -c --platform web` pass cleanly.
