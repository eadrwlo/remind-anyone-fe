# Feature Spec: Foreground Reminder List Refresh on Push & App Resume

## Metadata

- **Feature ID:** `FEAT-015`
- **Status:** `Implemented`
- **Owner:** `Frontend (Android + Web)`
- **Last Updated:** `2026-12-24`
- **Related Specs:** [`007-android-background-push-notification-scheduling.md`](./007-android-background-push-notification-scheduling.md), [`014-outgoing-reminder-refresh.md`](./014-outgoing-reminder-refresh.md)

---

## Goal & Non-Goals

### Goal
Ensure that when the recipient is viewing the Reminders screen (`app/(tabs)/index.tsx`) in the foreground and a remote reminder push arrives (`reminder_created`, `reminder_updated`, or `reminder_deleted`) — or when the app returns to the foreground (`AppState` → `'active'`) — the Reminders list automatically refreshes via `GET /reminders/` without requiring a manual pull-to-refresh or tab switch.

### Non-Goals
- Adding a visible "reminder deleted" banner/toast notification.
- Dismissing already-delivered notifications from the Android notification shade.
- Changing backend push payloads or API endpoints.
- Adding WebSocket/SSE connections or polling timers.
- Changing visual styling or adding new user-facing copy.

---

## EARS Requirements

- **`REQ-015-01` (Foreground Push List Refresh):**
  WHILE the Reminders screen (`app/(tabs)/index.tsx`) is focused, WHEN a remote reminder push (`reminder_created`, `reminder_updated`, `reminder_deleted`, or any push whose `data.source` is neither `'local_reminder'` nor `'push_announcement'`) arrives via either the foreground notification listener (`Notifications.addNotificationReceivedListener`) or the Android background task (`BACKGROUND_NOTIFICATION_TASK`), the app SHALL trigger a silent `GET /reminders/` refresh and update the rendered list.

- **`REQ-015-02` (Loop Guard for Local Notifications):**
  WHEN a notification arrives with `data.source === 'local_reminder'` or `data.source === 'push_announcement'`, the app SHALL NOT emit a reminder list refresh and SHALL NOT re-schedule or re-sync notifications in `handleIncomingPushNotificationAsync`.

- **`REQ-015-03` (Direct Foreground Cancellation for `reminder_deleted`):**
  WHEN `handleIncomingPushNotificationAsync` receives a foreground notification with `data.type === 'reminder_deleted'` and a finite numeric `data.reminderId`, it SHALL immediately cancel all scheduled local notifications for that `reminderId` via `cancelReminderNotificationAsync(reminderId)`.

- **`REQ-015-04` (App Resume List Refresh):**
  WHILE the Reminders screen (`app/(tabs)/index.tsx`) is focused, WHEN the app transitions to `AppState === 'active'` (resuming from background), the app SHALL trigger a silent `GET /reminders/` refresh so reminders created, updated, or deleted while backgrounded are reflected immediately.

- **`REQ-015-05` (Duplicate Emission Coalescing):**
  WHEN both `BACKGROUND_NOTIFICATION_TASK` and `Notifications.addNotificationReceivedListener` fire within a short window (`300ms`) for the same incoming push, the event emitter (`utils/reminderEvents.ts`) SHALL coalesce them into a single refresh emission so the UI does not issue redundant parallel `GET /reminders/` requests.

- **`REQ-015-06` (No Background UI Refetch When Blurred):**
  WHILE the Reminders screen is blurred (user is on Friends, Profile, or Create Reminder modal), incoming refresh events SHALL NOT trigger a `GET /reminders/` call in `app/(tabs)/index.tsx`; the existing `useFocusEffect` refresh SHALL handle updating the list upon returning to the Reminders tab.

- **`REQ-015-07` (Web & iOS Safety):**
  ON non-Android platforms (Web / iOS), `AppState` resume refresh SHALL remain safe and Android-only `expo-notifications` listeners/schedulers SHALL remain guarded by `Platform.OS === 'android'`.

### Truth Table — Foreground Refresh Triggers

| Reminders Screen State | Event | Refresh List? | Expected Result |
| :--- | :--- | :---: | :--- |
| Focused | Remote push (`reminder_created` / `reminder_updated` / `reminder_deleted`) | Yes (silent, coalesced) | Calls `GET /reminders/` and updates list |
| Focused | Local notification (`source: 'local_reminder'` or `'push_announcement'`) | No | Ignored (no loop, no refetch) |
| Focused | `AppState` changes to `'active'` | Yes (silent) | Calls `GET /reminders/` and updates list |
| Blurred (other tab / modal) | Remote push or `AppState` `'active'` | No | Deferred until `useFocusEffect` on return |
| Focused | Manual pull-to-refresh | Yes (with spinner) | Calls `GET /reminders/` with `RefreshControl` indicator |

---

## Architecture & Files

- **`utils/reminderEvents.ts`** (new):
  - Lightweight pub-sub (`onRemindersRefresh`, `emitRemindersRefresh`, `resetRemindersRefreshThrottleForTests`) with a `300ms` coalescing window.
  - Pure helper `shouldRefreshRemindersForNotificationData(data: unknown): boolean` returning `false` for `source === 'local_reminder'` or `source === 'push_announcement'`, and `true` otherwise.
- **`services/notifications.ts`**:
  - Guard `PUSH_ANNOUNCEMENT_SOURCE` alongside `LOCAL_REMINDER_SOURCE` in `handleIncomingPushNotificationAsync`.
  - Handle `type === 'reminder_deleted'` (numeric `reminderId`) directly via `cancelReminderNotificationAsync(reminderId)`.
- **`services/backgroundNotifications.ts`**:
  - Emit `emitRemindersRefresh()` on `delete`, `upsert`, and `sync_fallback` cases so data-only pushes routed through the task manager while foregrounded also refresh the UI list.
- **`app/_layout.tsx`**:
  - In `Notifications.addNotificationReceivedListener`, if `shouldRefreshRemindersForNotificationData(notification.request.content.data)` is true, call `emitRemindersRefresh()`.
  - In `AppState.addEventListener('change', ...)` (active for authenticated users across platforms), when `nextState === 'active'`, call `emitRemindersRefresh()` (and keep Android's `syncIncomingReminderNotificationsAsync(user.id)`).
- **`app/(tabs)/index.tsx`**:
  - Support `fetchReminders({ silent?: boolean })` so push/resume refreshes don't flash the pull-to-refresh spinner.
  - Inside `useFocusEffect`, subscribe to `onRemindersRefresh(() => { void fetchReminders({ silent: true }); })` and unsubscribe on blur.
- **`utils/__tests__/reminderEvents.test.ts`** (new):
  - Unit tests covering `onRemindersRefresh` / `emitRemindersRefresh`, `300ms` coalescing, unsubscribe cleanup, and `shouldRefreshRemindersForNotificationData` for `local_reminder`, `push_announcement`, `reminder_deleted`, `reminder_created`, `reminder_updated`, and missing/empty payloads.

---

## UI, Platform (Web vs Android) & i18n Impact

- **UI / Styling:** No visual or layout changes (`STYLE-RULES.md` preserved).
- **Web vs Android:** `utils/reminderEvents.ts` and `AppState` are platform-neutral; Android-only notification listeners remain gated by `Platform.OS === 'android'`.
- **Localization (`i18n`):** No new user-facing strings; EN/PL parity unchanged.
- **Privacy / GDPR & No-Contacts Check:** No new permissions, no contacts access, no new PII stored or logged.

---

## Verification Checklist

- [x] `node --test utils/__tests__/*.test.ts` passes including `reminderEvents.test.ts`.
- [x] `npx tsc --noEmit` exits 0.
- [x] `npm run lint` exits 0.
- [x] `npx expo export -c --platform web` exits 0.
