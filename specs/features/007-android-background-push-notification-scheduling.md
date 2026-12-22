# Feature Spec: Android Background Push Notification Scheduling

## Metadata

- **Feature ID:** `FEAT-007`
- **Status:** `Implemented`
- **Owner:** `Frontend (Android) + Backend (FastAPI)`
- **Last Updated:** `2026-12-22`
- **Builds On / Replaces Interim Delivery Of:** `FEAT-006` ([`006-android-local-notification-scheduling.md`](./006-android-local-notification-scheduling.md)), `FEAT-002` ([`002-reminders-and-notifications.md`](./002-reminders-and-notifications.md))

---

## Goal & Non-Goals

### Goal
Upgrade [`FEAT-006`](./006-android-local-notification-scheduling.md)'s temporary frontend-only delivery trigger to full background/terminated Android scheduling. When a friend creates (or updates/deletes) a reminder, Android wakes a background JS task via `expo-task-manager` upon receiving a headless data-only push and immediately schedules (or updates/cancels) the Level 1 local notification on the device — even when the app is backgrounded or force-closed and the user never taps the push or opens the app.

### Non-Goals
- Do **NOT** redesign the Level 1 timing rule (must reuse `computeReminderTriggerDate` from `utils/notificationSchedule.ts` unchanged).
- No Medium/High escalation tiers yet (no alarms, repeating nag notifications, or full-screen intents).
- No `SCHEDULE_EXACT_ALARM` permission.
- No iOS background fetch / silent push implementation yet.
- No Web support (Web safely no-ops).

---

## Architecture & Relationship to `FEAT-006`

### Reused Unchanged from `FEAT-006`
- `utils/notificationSchedule.ts` (`ONE_HOUR_MS`, `ONE_DAY_MS`, `LOCAL_REMINDER_ID_PREFIX`, `SchedulableReminder`, `getReminderNotificationId`, `isReminderNotificationId`, `computeReminderTriggerDate`)
- `REMINDER_LEVEL_1_CHANNEL_ID` (`'reminders-level-1'`) and `LOCAL_REMINDER_SOURCE` (`'local_reminder'`)
- `scheduleReminderNotificationAsync`, `cancelReminderNotificationAsync`, `cancelAllReminderNotificationsAsync`, `syncReminderNotificationsFromListAsync`, and `syncIncomingReminderNotificationsAsync` in `services/notifications.ts`
- `notifications.channelName`, `notifications.localTitle`, and `notifications.localBodyDue` in `i18n/en.json` and `i18n/pl.json`
- Foreground and app-open reconciliation in `app/_layout.tsx` and `app/(tabs)/index.tsx` retained as a Doze-mode / OEM battery-saver safety net

### Added / Changed in `FEAT-007`
1. **Frontend dependency & native rebuild:**
   - Install `expo-task-manager` (`npx expo install expo-task-manager`).
   - Requires a native Android rebuild (`npx expo prebuild --platform android` / Gradle / EAS build; cannot ship via OTA-only update).
2. **Frontend background task module (`services/backgroundNotifications.ts`):**
   - Imported at module top level in `app/_layout.tsx` (e.g., `import '@/services/backgroundNotifications';`) so `TaskManager.defineTask` executes before React mounts and when Android boots the headless JS runtime.
   - Defines `export const BACKGROUND_NOTIFICATION_TASK = 'REMIND_ANYONE_BACKGROUND_NOTIFICATION_TASK';` via `TaskManager.defineTask<Notifications.NotificationTaskPayload>(...)`.
   - Registers the task on Android only (`Platform.OS === 'android'`) via `Notifications.registerTaskAsync(BACKGROUND_NOTIFICATION_TASK)`.
3. **Backend change (`remind-anyone-be-fastapi/app/reminders/router.py`):**
   - Switch Expo push in `create_reminder` from a display notification (`title`/`body` + `data: { reminderId }`) to a high-priority **headless data-only push** (omit top-level `title`, `body`, and `sound`; set `priority: "high"`; include full reminder metadata in `data`: `type: "reminder_created"`, `reminderId`, `title`, `description`, `due_date`, `severity`, `creator_id`, `recipient_id`, `creatorUsername`) so FCM invokes the Android background task even when the app is terminated.
   - Optionally emit `type: "reminder_updated"` / `type: "reminder_deleted"` high-priority data-only pushes from `PUT /reminders/{id}` and `DELETE /reminders/{id}` so background devices reschedule or cancel `reminder-${id}` immediately.
4. **Two-stage local notification handling inside the background task:**
   - Because the remote push is data-only (no top-level `title`/`body`), the background task itself:
     1. Presents the immediate **"New Reminder from `<creatorUsername>`"** local notification (tagged with `data: { reminderId, source: 'push_announcement' }` on channel `'default'`), **and**
     2. Schedules the future **Level 1 reminder** local notification (tagged with `data: { reminderId, source: 'local_reminder', severity }` on channel `'reminders-level-1'` via `scheduleReminderNotificationAsync`).

---

## User Flows

1. **App is backgrounded or terminated on Android (primary flow):**
   - A friend creates a reminder (`POST /reminders/`).
   - The backend sends a high-priority headless data-only Expo Push to the recipient's device.
   - Android wakes `BACKGROUND_NOTIFICATION_TASK` without launching the UI.
   - The task parses `data.dataString` (or `data`), displays the immediate `"New Reminder from <creatorUsername>"` local notification on channel `'default'` (`source: 'push_announcement'`), and schedules the future `1D` / `1h` / `due_date` local notification on channel `'reminders-level-1'` (`source: 'local_reminder'`).
   - Even if the user swipes away or dismisses the announcement banner without opening the app, the scheduled Level 1 local notification still fires at the computed trigger time.
2. **App is foregrounded when push arrives:**
   - The background task and/or foreground listener receives the push and handles it cleanly without duplicate announcement banners or duplicate schedules (deduplicated by deterministic identifier `reminder-${id}` and `source` tags `'push_announcement'` / `'local_reminder'`).
3. **Payload missing `due_date` (rollout / backwards-compatibility fallback):**
   - If a push payload omits `due_date`, the background task reads the JWT `'token'` from `expo-secure-store` via `utils/storage.ts` (`services/api.ts` interceptor), fetches `GET /auth/me` and `GET /reminders/`, and calls `syncReminderNotificationsFromListAsync(reminders, user.id)`.
   - If the user is signed out (no token) or offline, the task logs the issue and returns gracefully without crashing.
4. **Optional update or delete push (`reminder_updated` / `reminder_deleted`):**
   - On `type === 'reminder_updated'`, the task reschedules `reminder-${id}` using updated `due_date` / `title` / `description` / `severity` (or cancels if `status === 'Completed'`).
   - On `type === 'reminder_deleted'`, the task calls `cancelReminderNotificationAsync(reminderId)`.
5. **Android Doze / OEM battery killer drops headless push:**
   - `FEAT-006`'s `AppState` `'active'` and `fetchReminders()` reconciliation remain active and catch up automatically the next time the user opens the app.

---

## Acceptance Criteria

- **Given** the Android app starts (either normal launch or headless background task launch)
  **When** `app/_layout.tsx` loads
  **Then** `services/backgroundNotifications.ts` is imported at module top level so `TaskManager.defineTask` is registered before mount, and `Notifications.registerTaskAsync(BACKGROUND_NOTIFICATION_TASK)` is called only when `Platform.OS === 'android'`.

- **Given** the app is backgrounded or force-closed/terminated on Android and notification permissions are granted
  **When** a high-priority headless data-only push (`type: 'reminder_created'`) arrives
  **Then** `BACKGROUND_NOTIFICATION_TASK` schedules `reminder-${id}` via `scheduleReminderNotificationAsync` (using `computeReminderTriggerDate`) **and** presents an immediate announcement notification (`source: 'push_announcement'`) on channel `'default'`.

- **Given** a notification payload has `source === 'local_reminder'`, `source === 'push_announcement'`, or is a tap response (`'actionIdentifier' in data`)
  **When** `BACKGROUND_NOTIFICATION_TASK` executes
  **Then** it exits immediately without displaying another announcement or re-scheduling (infinite-loop guard).

- **Given** a push payload arrives during rollout without `due_date`
  **When** `BACKGROUND_NOTIFICATION_TASK` runs
  **Then** it checks `'token'` via `utils/storage.ts`, fetches `GET /auth/me` and `GET /reminders/` if authenticated, and calls `syncReminderNotificationsFromListAsync`; if signed out or offline, it logs and returns cleanly without throwing.

- **Given** a friend creates a reminder via `POST /reminders/` on the FastAPI backend
  **When** the backend dispatches the Expo Push message
  **Then** it sends a high-priority (`priority: "high"`) data-only payload with no top-level `title`, `body`, or `sound` and includes all required `data` fields (`type`, `reminderId`, `title`, `description`, `due_date`, `severity`, `creator_id`, `recipient_id`, `creatorUsername`).

- **Given** the app runs on Web or iOS (`Platform.OS !== 'android'`)
  **When** startup or notification handling runs
  **Then** `Notifications.registerTaskAsync` and Android channel/scheduler APIs are never invoked.

---

## API & Data Contract

### Backend Headless Expo Push Payload (`remind-anyone-be-fastapi/app/reminders/router.py`)

Omit top-level `title`, `body`, and `sound` so Android delivers the message to `BACKGROUND_NOTIFICATION_TASK` instead of auto-displaying a system tray notification while bypassing JS.

#### `reminder_created` (Required in `POST /reminders/`)
```json
{
  "to": "ExponentPushToken[...]",
  "priority": "high",
  "data": {
    "type": "reminder_created",
    "reminderId": 123,
    "title": "Take medication",
    "description": "With dinner",
    "due_date": "2026-12-20T18:00:00Z",
    "severity": "Medium",
    "creator_id": 7,
    "recipient_id": 42,
    "creatorUsername": "alice"
  }
}
```

#### Optional Update / Delete Pushes (`PUT /reminders/{id}`, `DELETE /reminders/{id}`)
```json
{
  "to": "ExponentPushToken[...]",
  "priority": "high",
  "data": {
    "type": "reminder_updated",
    "reminderId": 123,
    "title": "Take medication",
    "description": "With dinner",
    "due_date": "2026-12-20T19:00:00Z",
    "severity": "High",
    "status": "Created",
    "creator_id": 7,
    "recipient_id": 42
  }
}
```
```json
{
  "to": "ExponentPushToken[...]",
  "priority": "high",
  "data": {
    "type": "reminder_deleted",
    "reminderId": 123
  }
}
```

### `NotificationTaskPayload` Parsing Notes (`expo-notifications` `~0.32.16`)
In `expo-notifications` `~0.32.16`, `Notifications.NotificationTaskPayload` is a union of `NotificationResponse` (which has `'actionIdentifier' in data`) and the headless remote payload:
```ts
{
  notification: Record<string, unknown> | null; // null for headless background notifications
  data: {
    dataString?: string; // JSON-encoded custom `data` object delivered by FCM on Android
    [key: string]: unknown;
  };
  aps?: Record<string, unknown>;
}
```
1. If `!payload || error` -> return early.
2. If `'actionIdentifier' in payload` -> return early (tap response, not an incoming push).
3. Parse custom data:
   - If `typeof payload.data?.dataString === 'string'`, parse `JSON.parse(payload.data.dataString)` inside `try/catch`.
   - Otherwise inspect `payload.data` directly (or `payload.notification` content data when foregrounded).
4. Check `source === 'local_reminder' || source === 'push_announcement'` -> return early.

### Headless Secure Storage Access (`utils/storage.ts` & `services/api.ts`)
- On Android, `utils/storage.ts` reads `'token'` via `expo-secure-store` (`SecureStore.getItemAsync('token')`), and `services/api.ts` attaches `Authorization: Bearer <token>` in its Axios request interceptor.
- In the fallback sync path (when `due_date` is missing from push `data`), the headless task checks `const token = await Storage.getItem('token')`, returns early if `!token`, and otherwise calls `api.get('/auth/me')` and `api.get('/reminders/')`.

---

## UI, Platform (Web vs Android) & i18n Impact

- **UI / Styling:** No UI layout or theme changes. Uses existing `'default'` channel for the immediate announcement and `'reminders-level-1'` (`#1E6DAC` `lightColor`) for the scheduled reminder.
- **Web vs Android:**
  - **Android:** Requires `expo-task-manager` native module and a full Android native rebuild (Gradle / EAS build; not compatible with OTA-only delivery over an older binary).
  - **Web & iOS:** Must guard all `registerTaskAsync` and Android scheduling/channel calls with `Platform.OS === 'android'` so Web and iOS safely no-op.
- **Localization (`i18n/en.json` and `i18n/pl.json`):** Add the following keys alongside `FEAT-006`'s `notifications.*` keys:

| Key | `i18n/en.json` | `i18n/pl.json` |
| --- | --- | --- |
| `notifications.newReminderTitle` | `"New Reminder from {{username}}"` | `"Nowe przypomnienie od {{username}}"` |
| `notifications.newReminderTitleFallback` | `"New Reminder"` | `"Nowe przypomnienie"` |

- **Privacy / GDPR:**
  - No new device permissions requested (no `READ_CONTACTS`, no `SCHEDULE_EXACT_ALARM`).
  - Push payload carries reminder metadata already authorized under the existing FCM / Expo Push disclosure in `public/privacy/`.

---

## Verification Checklist

- [x] Feature behavior satisfies all `Given / When / Then` acceptance criteria (frontend unit tests + real Android emulator E2E `e2e/tests/007-background-notifications.e2e.ts` against Cloud Run backend; supersedes `FEAT-006`/`FEAT-009` interim `TC-13`).
- [x] `i18n/en.json` and `i18n/pl.json` contain matching `notifications.newReminderTitle` and `notifications.newReminderTitleFallback` keys (plus all `FEAT-006` `notifications.*` keys).
- [x] `npx tsc --noEmit` passes with zero errors.
- [x] Backend `pytest` tests in `remind-anyone-be-fastapi` updated and passing for the new high-priority data-only push payload (deployed on Cloud Run `remindanyone-00003-tpd`).
- [x] Web build/runtime unaffected (no `UnavailabilityError` or task registration errors in browser console; all `TaskManager` / `registerTaskAsync` calls guarded by `Platform.OS === 'android'`).
- [x] Android background push E2E test (`e2e/tests/007-background-notifications.e2e.ts`, `TC-07-01` on `pixel_34`):
  - Backgrounded app registers a real FCM-backed `ExponentPushToken` with Cloud Run.
  - Friend creates a reminder via `POST /reminders/`.
  - Headless background task displays immediate announcement on `'default'` channel and schedules the local reminder in `SharedPreferencesNotificationsStore.xml` on `'reminders-level-1'` (`source: 'local_reminder'`) while the app remains in the background.
- [x] No secrets or untracked credentials introduced.
