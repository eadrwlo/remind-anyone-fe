# Feature Spec: Severity-Based Local Notification Cadence

## Metadata

- **Feature ID:** `FEAT-008`
- **Status:** `Draft`
- **Owner:** `Frontend (Android)`
- **Last Updated:** `2026-12-20`
- **Builds On:** `FEAT-006` ([`006-android-local-notification-scheduling.md`](./006-android-local-notification-scheduling.md))
- **Related Specs:** [`002-reminders-and-notifications.md`](./002-reminders-and-notifications.md), [`007-android-background-push-notification-scheduling.md`](./007-android-background-push-notification-scheduling.md), [`009-automated-unit-and-emulator-e2e-phase1.md`](./009-automated-unit-and-emulator-e2e-phase1.md), [`CONSTITUTION.md`](../CONSTITUTION.md), [`STYLE-RULES.md`](../../STYLE-RULES.md)
- **Technical Plan:** [`plans/008-severity-based-notification-cadence.md`](../../plans/008-severity-based-notification-cadence.md)

---

## Goal & Non-Goals

### Goal
Extend `FEAT-006`'s uniform Android local notification scheduling so the notification cadence and Android channel importance scale with reminder `severity` (`'Low' | 'Medium' | 'High'`):
- **`Low`:** Preserves the exact `FEAT-006` single-trigger rule (`due - 24h`, `due - 1h`, or `due`).
- **`Medium`:** Schedules a progressive multi-slot cadence for all upcoming offsets (`24h`, `6h`, `1h`, `15m`, `0m` at `due_date`).
- **`High`:** Schedules a maximum-urgency multi-slot cadence for all upcoming offsets (`24h`, `12h`, `1h`, `10m`, `5m`, `1m`, `0m` at `due_date`).

### Non-Goals
- No new Android permissions — specifically **no `SCHEDULE_EXACT_ALARM`**, **no `USE_FULL_SCREEN_INTENT`**, and **no `READ_CONTACTS`**.
- No new npm dependencies, native modules, Gradle rebuilds, or changes under `android/` or `package.json`.
- No backend API or database changes (`remind-anyone-be-fastapi`).
- No headless background push delivery (`expo-task-manager` remains scoped to `FEAT-007`, which will automatically inherit this cadence via `services/notifications.ts`).
- No full-screen alarm UI, repeating indefinite snooze loops past `due_date`, or custom audio asset bundles.
- No iOS or Web local notification scheduling (must continue to safely no-op outside Android).
- No UI layout, screen, or theme changes.

---

## User Flows

1. **Incoming `Low` reminder scheduled:** On Android, an active incoming `Low` reminder schedules a single upcoming slot (`24h`, `1h`, or `0m`) on channel `'reminders-level-1'` (`DEFAULT` importance) with identifier `reminder-${id}-${slotKey}`.
2. **Incoming `Medium` reminder scheduled:** On Android, an active incoming `Medium` reminder schedules every future slot from `[24h, 6h, 1h, 15m, 0m]` on channel `'reminders-level-2'` (`HIGH` importance), each with identifier `reminder-${id}-${slotKey}`.
3. **Incoming `High` reminder scheduled:** On Android, an active incoming `High` reminder schedules every future slot from `[24h, 12h, 1h, 10m, 5m, 1m, 0m]` on channel `'reminders-level-3'` (`MAX` importance + vibration pattern `[0, 250, 250, 250]`), each with identifier `reminder-${id}-${slotKey}`.
4. **Severity or `due_date` change / legacy migration:** When a reminder is re-synced after its `severity` or `due_date` changes — or when upgrading from `FEAT-006`'s legacy `reminder-${id}` format — all obsolete and legacy identifiers for that `reminderId` are cancelled before scheduling the current active slots.
5. **Completion, deletion, or expiry cleanup:** Marking an incoming reminder `Completed`, deleting it on the backend, or letting `due_date` pass immediately cancels every scheduled slot (and any legacy `reminder-${id}`) associated with that `reminderId`.
6. **Sign-out cleanup:** Signing out cancels all scheduled notifications matching `reminder-*`, clearing every severity's multi-slot schedules while leaving non-reminder notifications untouched.
7. **Local trigger delivery & loop prevention:** Each delivered local slot includes `data: { reminderId, source: 'local_reminder', severity, slotKey }`, ensuring `handleIncomingPushNotificationAsync` ignores local triggers and never re-schedules in a loop.
8. **Non-Android & permission-denied safety:** Web, iOS, and Android devices without `POST_NOTIFICATIONS` permission safely no-op without throwing.

---

## Behavioral Requirements (EARS)

- **`REQ-008-01` (`Low` Cadence):** IF `severity === 'Low'`, WHEN computing scheduled slots via `computeReminderTriggerDates(dueDateIso, 'Low', now)`, the app SHALL preserve the exact `FEAT-006` single-trigger rule: return `[24h]` (`due - 24h`) when `remaining > 24h`, `[1h]` (`due - 1h`) when `1h < remaining <= 24h`, or `[0m]` (`due`) when `0 < remaining <= 1h`.
- **`REQ-008-02` (`Medium` Cadence):** IF `severity === 'Medium'`, WHEN computing scheduled slots via `computeReminderTriggerDates(dueDateIso, 'Medium', now)`, the app SHALL evaluate offsets `[24h, 6h, 1h, 15m, 0m]` and return all slots strictly in the future (`triggerDate.getTime() > now.getTime()`) ordered chronologically (from earliest trigger / largest offset to `0m`).
- **`REQ-008-03` (`High` Cadence):** IF `severity === 'High'`, WHEN computing scheduled slots via `computeReminderTriggerDates(dueDateIso, 'High', now)`, the app SHALL evaluate offsets `[24h, 12h, 1h, 10m, 5m, 1m, 0m]` and return all slots strictly in the future (`triggerDate.getTime() > now.getTime()`) ordered chronologically (from earliest trigger / largest offset to `0m`).
- **`REQ-008-04` (Past / Invalid Exclusion):** IF `due_date - now <= 0` OR `due_date` (or `now`) is unparseable (`NaN`), WHEN computing scheduled slots for any severity, `computeReminderTriggerDates` SHALL return `[]`, AND scheduling SHALL skip creating notifications and cancel any existing schedules for that `reminderId`.
- **`REQ-008-05` (Backward Compatibility):** WHEN other modules or tests (`FEAT-006`, `FEAT-007`, `FEAT-009`) import `utils/notificationSchedule.ts`, the module SHALL continue exporting `computeReminderTriggerDate(dueDateIso, now)`, `getReminderNotificationId(reminderId)`, and `isReminderNotificationId(identifier)` with unchanged signatures and `FEAT-006` behavior, while adding `computeReminderTriggerDates(dueDateIso, severity, now)`, `getReminderSlotNotificationId(reminderId, slotKey)`, and `isReminderNotificationForId(identifier, reminderId)`.
- **`REQ-008-06` (Deterministic Slot IDs & Collision-Free Matching):** WHEN scheduling or matching local reminder notifications, the app SHALL assign slot identifier `reminder-${id}-${slotKey}` (with `slotKey` in `'24h' | '12h' | '6h' | '1h' | '15m' | '10m' | '5m' | '1m' | '0m'`), `isReminderNotificationId(id)` SHALL continue matching `id.startsWith('reminder-')`, AND `isReminderNotificationForId(identifier, reminderId)` SHALL match both exact `reminder-${reminderId}` (legacy `FEAT-006`) and `reminder-${reminderId}-*` (multi-slot) without false-matching prefix collisions (e.g., `reminder-4` MUST NOT match `reminder-42` or `reminder-42-1h`).
- **`REQ-008-07` (Per-Severity Android Channels):** WHILE running on Android, WHEN notification channels are configured, the app SHALL preserve `'default'` (`FEAT-002`) and `'reminders-level-1'` (`Low`, `AndroidImportance.DEFAULT`, `notifications.channelName`, `lightColor: '#1E6DAC'`), AND SHALL configure `'reminders-level-2'` (`Medium`, `AndroidImportance.HIGH`, `notifications.channelNameMedium`, `lightColor: '#1E6DAC'`) and `'reminders-level-3'` (`High`, `AndroidImportance.MAX`, `notifications.channelNameHigh`, `lightColor: '#1E6DAC'`, `vibrationPattern: [0, 250, 250, 250]`), routing each scheduled slot to its severity's channel without requesting new Android permissions.
- **`REQ-008-08` (Multi-Slot Scheduling, Reconciliation & Cleanup):** WHILE authenticated on Android, WHEN scheduling or reconciling incoming reminders (`scheduleReminderNotificationAsync`, `syncReminderNotificationsFromListAsync`) or cancelling a reminder (`cancelReminderNotificationAsync`), the app SHALL cancel every legacy (`reminder-${id}`) and obsolete (`reminder-${id}-*`) slot for completed, deleted, expired, outgoing, or modified reminders, schedule every active upcoming slot with `content.data = { reminderId, source: 'local_reminder', severity, slotKey }`, and keep repeated syncs idempotent.
- **`REQ-008-09` (Sign-Out Cleanup & Loop Guard):** WHEN the user signs out (`cancelAllReminderNotificationsAsync`), the app SHALL cancel all scheduled notifications matching `isReminderNotificationId` (`reminder-*`) while leaving unrelated notifications untouched; AND WHEN a foreground notification arrives with `data.source === 'local_reminder'`, `handleIncomingPushNotificationAsync` SHALL return immediately without re-scheduling.
- **`REQ-008-10` (Permission, Error & Platform Safety):** IF `Platform.OS !== 'android'`, notification permission status is not `'granted'`, OR any Expo/API call throws, WHEN any notification helper executes, the app SHALL safely skip/no-op and contain errors without unhandled promise rejections or crashes.

---

### Severity Cadence Truth Table

Every cell lists the ordered `slotKey`s returned by `computeReminderTriggerDates(dueDateIso, severity, now)` (where each `triggerDate = due_date - offsetMs` satisfies `triggerDate > now`).

| Remaining (`due_date - now`) | `Low` (`FEAT-006` baseline) | `Medium` (`24h, 6h, 1h, 15m, 0m`) | `High` (`24h, 12h, 1h, 10m, 5m, 1m, 0m`) | Ref |
| --- | --- | --- | --- | --- |
| `48h` | `['24h']` (1) | `['24h', '6h', '1h', '15m', '0m']` (5) | `['24h', '12h', '1h', '10m', '5m', '1m', '0m']` (7) | `REQ-008-01..03` |
| `24h` *(exact)* | `['1h']` (1) | `['6h', '1h', '15m', '0m']` (4) | `['12h', '1h', '10m', '5m', '1m', '0m']` (6) | `REQ-008-01..03` |
| `18h` | `['1h']` (1) | `['6h', '1h', '15m', '0m']` (4) | `['12h', '1h', '10m', '5m', '1m', '0m']` (6) | `REQ-008-01..03` |
| `8h` | `['1h']` (1) | `['6h', '1h', '15m', '0m']` (4) | `['1h', '10m', '5m', '1m', '0m']` (5) | `REQ-008-01..03` |
| `2h` | `['1h']` (1) | `['1h', '15m', '0m']` (3) | `['1h', '10m', '5m', '1m', '0m']` (5) | `REQ-008-01..03` |
| `1h` *(exact)* | `['0m']` (1) | `['15m', '0m']` (2) | `['10m', '5m', '1m', '0m']` (4) | `REQ-008-01..03` |
| `20m` | `['0m']` (1) | `['15m', '0m']` (2) | `['10m', '5m', '1m', '0m']` (4) | `REQ-008-01..03` |
| `7m` | `['0m']` (1) | `['0m']` (1) | `['5m', '1m', '0m']` (3) | `REQ-008-01..03` |
| `2m` | `['0m']` (1) | `['0m']` (1) | `['1m', '0m']` (2) | `REQ-008-01..03` |
| `30s` | `['0m']` (1) | `['0m']` (1) | `['0m']` (1) | `REQ-008-01..03` |
| `0m` *(exact)* | `[]` (0) | `[]` (0) | `[]` (0) | `REQ-008-04` |
| `-5m` *(past)* | `[]` (0) | `[]` (0) | `[]` (0) | `REQ-008-04` |
| `"not-a-date"` | `[]` (0) | `[]` (0) | `[]` (0) | `REQ-008-04` |

---

## API & Data Contract

- **Backend Endpoints (unchanged, via `services/api.ts`):**
  - `GET /reminders/` → returns `SchedulableReminder[]` including `severity: 'Low' | 'Medium' | 'High'`.
  - `PUT /reminders/:id` (`{ status: 'Completed' }`) → triggers `cancelReminderNotificationAsync(id)` to clear all slots for `id`.
- **Pure Timing Types (`utils/notificationSchedule.ts`):**
  - `ReminderSeverity = 'Low' | 'Medium' | 'High'`
  - `NotificationSlotKey = '24h' | '12h' | '6h' | '1h' | '15m' | '10m' | '5m' | '1m' | '0m'`
  - `ScheduledSlot = { slotKey: NotificationSlotKey; offsetMs: number; triggerDate: Date }`
- **Android Channel Mapping (`services/notifications.ts`):**

| Severity | Channel ID Constant | Channel ID | Android Importance | Vibration | `lightColor` | Name i18n Key |
| --- | --- | --- | --- | --- | --- | --- |
| `'Low'` | `REMINDER_LEVEL_1_CHANNEL_ID` | `'reminders-level-1'` | `AndroidImportance.DEFAULT` | Default | `#1E6DAC` | `notifications.channelName` |
| `'Medium'` | `REMINDER_LEVEL_2_CHANNEL_ID` | `'reminders-level-2'` | `AndroidImportance.HIGH` | Default | `#1E6DAC` | `notifications.channelNameMedium` |
| `'High'` | `REMINDER_LEVEL_3_CHANNEL_ID` | `'reminders-level-3'` | `AndroidImportance.MAX` | `[0, 250, 250, 250]` | `#1E6DAC` | `notifications.channelNameHigh` |

- **Local Schedule Identity & Metadata:**
  - Slot identifier: `reminder-${id}-${slotKey}` (e.g., `reminder-42-24h`, `reminder-42-12h`, `reminder-42-6h`, `reminder-42-1h`, `reminder-42-15m`, `reminder-42-10m`, `reminder-42-5m`, `reminder-42-1m`, `reminder-42-0m`).
  - Content `data`: `{ reminderId: number, source: 'local_reminder', severity: ReminderSeverity, slotKey: NotificationSlotKey }`.
  - Trigger: `{ type: Notifications.SchedulableTriggerInputTypes.DATE, date: slot.triggerDate, channelId: getReminderChannelId(reminder.severity) }`.
- **Local Storage:** Zero new keys in `utils/storage.ts`. All scheduled notifications remain solely in Expo's Android scheduled notification store (`SharedPreferencesNotificationsStore.xml`).

---

## UI, Platform (Web vs Android) & i18n Impact

- **UI / Styling:** Zero layout, screen, or theme changes; all three reminder channels use the `#1E6DAC` brand cobalt `lightColor` per [`STYLE-RULES.md`](../../STYLE-RULES.md).
- **Web vs Android:**
  - **Android (`Platform.OS === 'android'`):** Full multi-slot scheduling, per-severity channels, and multi-slot/legacy cleanup. Note: Because `SCHEDULE_EXACT_ALARM` is not requested, short-offset slots (`5m`, `1m`, `0m`) on Android 14+ use standard inexact `AlarmManager` delivery windows and may batch slightly under Doze/power-save conditions.
  - **Web & iOS (`Platform.OS !== 'android'`):** Strict early-return no-ops; zero `UnavailabilityError` exceptions.
- **Localization (`i18n/en.json`, `i18n/pl.json`):**

| Key | Status | EN (`i18n/en.json`) | PL (`i18n/pl.json`) |
| --- | --- | --- | --- |
| `notifications.channelName` | Existing (`FEAT-006`) | `"Reminder Alerts"` | `"Alerty przypomnień"` |
| `notifications.channelNameMedium` | **New (`FEAT-008`)** | `"Medium Priority Reminders"` | `"Przypomnienia średniego priorytetu"` |
| `notifications.channelNameHigh` | **New (`FEAT-008`)** | `"High Priority Reminders"` | `"Przypomnienia wysokiego priorytetu"` |
| `notifications.localTitle` | Existing (`FEAT-006`) | `"Reminder: {{title}}"` | `"Przypomnienie: {{title}}"` |
| `notifications.localBodyDue` | Existing (`FEAT-006`) | `"Due: {{time}}"` | `"Termin: {{time}}"` |

- **Privacy / GDPR:** Reuses the existing Android notification permission (`FEAT-002`). Zero new permissions (`READ_CONTACTS`, `SCHEDULE_EXACT_ALARM`, etc.), zero new server-side data collection, and no changes required in `public/privacy/` or `public/delete-account/`.

---

## Verification Checklist

- [ ] All EARS requirements `REQ-008-01` – `REQ-008-10` satisfied.
- [ ] Every truth-table row (`48h`, `24h`, `18h`, `8h`, `2h`, `1h`, `20m`, `7m`, `2m`, `30s`, `0m`, `-5m`, `"not-a-date"`) passes for `Low`, `Medium`, and `High` under `node --test`.
- [ ] Backward compatibility verified: `computeReminderTriggerDate`, `getReminderNotificationId`, and `isReminderNotificationId` pass all existing `FEAT-006` assertions unchanged.
- [ ] Identifier matching verified: `isReminderNotificationForId` matches both legacy `reminder-4` and `reminder-4-1h` while rejecting `reminder-42` and `reminder-42-1h`.
- [ ] `i18n/en.json` and `i18n/pl.json` have matching keys across all 5 `notifications.*` keys.
- [ ] Android emulator verification (`pixel_34` / `galaxy_s25_34`) confirms all 3 channels (`reminders-level-1`, `reminders-level-2`, `reminders-level-3`), multi-slot `SharedPreferencesNotificationsStore.xml` / `dumpsys alarm` entries, completion/deletion/sign-out multi-slot cleanup, and live delivery without loop regression.
- [ ] `npx tsc --noEmit` and `npm run lint` pass with zero errors.
- [ ] Zero diff on `package.json`, `package-lock.json`, and `android/`.
- [ ] No secrets or untracked credentials introduced.
