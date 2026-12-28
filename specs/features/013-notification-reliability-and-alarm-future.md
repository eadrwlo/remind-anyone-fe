# Feature Spec: Future Notification Reliability & Alarm Enhancements

## Metadata

- **Feature ID:** `FEAT-013`
- **Status:** `Track 1 Implemented (Tracks 2–4 Draft Roadmap)`
- **Owner:** `Frontend (Android) + Backend (FastAPI)`
- **Last Updated:** `2026-12-28`
- **Builds On:** `FEAT-011` ([`011-android-exact-alarm-reliability.md`](./011-android-exact-alarm-reliability.md)), `FEAT-012` ([`012-high-priority-notification-escalation.md`](./012-high-priority-notification-escalation.md))
- **Related Specs:** [`006-android-local-notification-scheduling.md`](./006-android-local-notification-scheduling.md), [`007-android-background-push-notification-scheduling.md`](./007-android-background-push-notification-scheduling.md), [`008-severity-based-notification-cadence.md`](./008-severity-based-notification-cadence.md), [`CONSTITUTION.md`](../CONSTITUTION.md)
- **Technical Plan:** [`plans/013-notification-reliability-and-alarm-future.md`](../../plans/013-notification-reliability-and-alarm-future.md)

---

## Goal & Non-Goals

### Goal
Capture the next-tier reliability and alarm-grade delivery enhancements beyond `FEAT-011` (`SCHEDULE_EXACT_ALARM`) and `FEAT-012` (High-priority sound/alarm stream escalation) so that even under aggressive OEM power management (Samsung One UI *Deep Sleeping apps*) and Android Deep Doze's 9-minute `setExactAndAllowWhileIdle` throttle, critical reminders fire **to the exact second**.

### Non-Goals
- Not scheduled for immediate implementation; serves as an anchored roadmap spec to be promoted and scoped once `FEAT-011` and `FEAT-012` are verified on physical devices.
- Never introduces `READ_CONTACTS` or compromises GDPR/Privacy Policy invariants.

---

## Future Enhancement Tracks

### Track 1 — Battery Optimization ("Unrestricted") Onboarding & Diagnostics (`Implemented`)
- **Problem:** Even with `SCHEDULE_EXACT_ALARM` (`FEAT-011`) and backend `"priority": "high"` FCM data pushes (verified in `remind-anyone-be-fastapi/app/reminders/router.py` `_send_expo_data_push`), Android Deep Doze throttles `setExactAndAllowWhileIdle` to ~1 alarm per 9 minutes, and Samsung One UI Device Care / App Freezer (`isFrozen=true`, `standbyBucket=30/40`) can defer background push delivery and local alarm scheduling until the app is opened.
- **Implemented Behavior:**
  - Consolidated **Notification Reliability** card on `app/(tabs)/profile.tsx` (Android-only) showing live status badges and shortcuts for:
    1. Notifications (`POST_NOTIFICATIONS`)
    2. Exact Alarms (`SCHEDULE_EXACT_ALARM` — from `FEAT-011`)
    3. Battery Usage → **Unrestricted** (`PowerManager.isIgnoringBatteryOptimizations` live badge via `ExactAlarmModule` when available + 1-tap intent to `android.settings.IGNORE_BATTERY_OPTIMIZATION_SETTINGS`, falling back to `Linking.openSettings()`).
  - In-app **Send Test Alert** button scheduling a `+3s` test notification on `REMINDER_LEVEL_3_CHANNEL_ID` (`reminders-level-3-v2`) so users can verify sound + vibration immediately.

### Track 2 — Native `AlarmManager.setAlarmClock()` for `High` Due-Time Slot (Zero Doze Throttling)
- **Problem:** `setAlarmClock()` is the only Android local alarm API completely exempt from both Deep Doze and the 9-minute rate limit, without requiring Battery = Unrestricted.
- **Proposed Behavior:**
  - Use a small Expo native module (Kotlin) or `@notifee/react-native` to schedule the final `0m` (and optionally `5m`/`1m`) `High`-severity slots via `AlarmManager.setAlarmClock()`.
  - Optionally pair with `USE_FULL_SCREEN_INTENT` (Option C from `FEAT-012`) if Google Play Console approval is obtained.

### Track 3 — Backend Scheduled High-Priority FCM Push Backup (Online Redundancy)
- **Problem:** If a phone is rebooted before local alarms are restored or an OEM aggressively kills local alarm receivers, a server-triggered high-priority FCM data push (`priority: "high"`) wakes Android out of Doze immediately.
- **Proposed Behavior:**
  - Add a lightweight backend job scheduler (e.g., Google Cloud Tasks or Cloud Scheduler hitting `remind-anyone-be-fastapi`) that dispatches a high-priority Expo/FCM push at `due_date` for uncompleted `High`-severity reminders.
  - Deduplicate on the client by `reminderId` + `slotKey` so the user is never double-notified when both local alarm and server push fire.

### Track 4 — User-Configurable Cadence & Quiet Hours / 4th `Critical` Tier
- Allow recipients to customize their per-severity sound/cadence or introduce a 4th `Critical` severity tier (backend enum + UI selector) if users want `High` to stay quieter in Vibrate mode while reserving alarm-stream audio for emergencies.

---

## EARS Requirements

### Track 1 (Implemented)
- **`REQ-013-01` (Reliability Diagnostics Card):** WHILE running on Android, WHEN the user opens the Profile tab, the app SHALL display a Notification Reliability card showing live status badges for Notifications (`POST_NOTIFICATIONS`), Exact Alarms (`SCHEDULE_EXACT_ALARM`), and Battery Usage (`PowerManager.isIgnoringBatteryOptimizations`: `Unrestricted` / `Optimized`), refreshing on screen focus.
- **`REQ-013-02` (Battery Settings Shortcut):** WHILE running on Android, WHEN the user taps the Battery Usage settings button in Profile, the app SHALL open Android's battery optimization settings list (`android.settings.IGNORE_BATTERY_OPTIMIZATION_SETTINGS`), falling back to `Linking.openSettings()`.
- **`REQ-013-03` (High-Priority Test Alert):** WHILE running on Android, WHEN the user taps **Send Test Alert** in Profile:
  - IF notification permission is granted, the app SHALL schedule a `+3s` test notification on `REMINDER_LEVEL_3_CHANNEL_ID` and display localized confirmation feedback.
  - IF notification permission is denied, the app SHALL NOT schedule a notification and SHALL display localized permission-denied feedback.
- **`REQ-013-04` (EN/PL i18n Parity & No Contacts):** All user-facing strings for Track 1 SHALL have matching English (`i18n/en.json`) and Polish (`i18n/pl.json`) translations, and Track 1 SHALL NOT access device contacts or collect new PII.

### Tracks 2–3 (Draft — To Be Finalized Per Track)
- **`REQ-013-05` (AlarmClock Exemption — Track 2):** IF `High`-severity `0m` alarm is scheduled via Track 2 native module, WHEN the device is in Deep Doze, the system SHALL wake and fire within ±5 seconds of `due_date` without 9-minute Doze batching.
- **`REQ-013-06` (Deduplicated Server Backup — Track 3):** IF a server-triggered due-time push arrives for a reminder slot already delivered locally, WHEN handled on Android, the app SHALL suppress duplicate notification posting.

---

## Privacy / GDPR & Google Play Policy Notes

- **Track 1 (`ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS`):** Safe on Google Play (unlike `REQUEST_IGNORE_BATTERY_OPTIMIZATIONS`, which is restricted — always open the general settings list, never request direct whitelist dialog without Play justification).
- **Track 2 (`setAlarmClock` / `USE_FULL_SCREEN_INTENT`):** `setAlarmClock` shows an alarm icon in the Android status bar; `USE_FULL_SCREEN_INTENT` requires Play Console declaration on Android 14+.
- **Track 3 (Backend push):** Reuses existing `expo_push_token` and reminder `due_date` already disclosed in `public/privacy/index.html`.
