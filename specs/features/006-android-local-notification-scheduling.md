# Feature Spec: Android Local Notification Scheduling (Level 1)

## Metadata

- **Feature ID:** `FEAT-006`
- **Status:** `Implemented`
- **Owner:** `Frontend (Android)`
- **Last Updated:** `2026-12-20`
- **Related Specs:** [`002-reminders-and-notifications.md`](./002-reminders-and-notifications.md), [`CONSTITUTION.md`](../CONSTITUTION.md), [`STYLE-RULES.md`](../../STYLE-RULES.md)
- **Planned Upgrade:** `FEAT-007` ([`007-android-background-push-notification-scheduling.md`](./007-android-background-push-notification-scheduling.md))
- **Delivery Strategy:** `Temporary / Interim (Frontend-only; see FEAT-007 for full background/killed delivery)`
- **Technical Plan:** [`plans/006-android-local-notification-scheduling.md`](../../plans/006-android-local-notification-scheduling.md)
- **Atomic Task Cards:** [`tasks/006-android-local-notification-scheduling/README.md`](../../tasks/006-android-local-notification-scheduling/README.md)
- **Test Spec:** [`tests/006-android-local-notification-scheduling-emulator-tests.md`](../tests/006-android-local-notification-scheduling-emulator-tests.md)

---

## Goal & Non-Goals

> [!NOTE]
> **Temporary / Interim Delivery Strategy:** Foreground-push, notification-tap, and app-open/resume sync delivery in `FEAT-006` is an interim frontend-only solution requiring no native rebuilds or backend changes. Full background/killed Android delivery is tracked in [`FEAT-007`](./007-android-background-push-notification-scheduling.md), which will reuse the pure timing module, channel, i18n keys, deterministic `reminder-${id}` IDs, and scheduling/cancellation helpers defined here.

### Goal
Schedule Level 1 local Android notifications using `expo-notifications` (`~0.32.16`) for authenticated users' incoming, active, future reminders: **24 hours before** `due_date` when `> 24h` remain, **1 hour before** `due_date` when `1h < remaining <= 24h`, or **at `due_date`** when `0 < remaining <= 1h`. This baseline applies uniformly to all severities (`'Low' | 'Medium' | 'High'`).

### Non-Goals
- No `expo-task-manager` or headless background task execution when the app is force-closed/killed (deferred to `FEAT-007`).
- No backend changes (`remind-anyone-be-fastapi`), new endpoints, or mandatory push payload changes.
- No new native dependencies, Gradle rebuilds, edits under `android/` or `package.json`, or `SCHEDULE_EXACT_ALARM` permission.
- No Medium/High escalation tiers (no alarms, repeating nags, full-screen intents, or custom sounds).
- No iOS or Web local notification scheduling (must safely no-op outside Android).
- No UI redesign or new screens.

---

## User Flows

1. **Foreground push received:** On Android, an incoming push triggers direct scheduling if the payload carries full reminder fields; otherwise the app reconciles against `GET /reminders/`.
2. **Notification tap / cold-start:** Tapping a notification (foreground, background, or cold-start launch) triggers incoming reminder reconciliation.
3. **Startup, foreground resume & list sync:** Authenticated Android startup, `AppState` transition to `'active'`, and Reminders list fetches reconcile active incoming reminders.
4. **Local trigger delivery:** At trigger time, Android displays the localized Level 1 alert on channel `'reminders-level-1'` tagged `source: 'local_reminder'`.
5. **Completion cleanup:** Marking an incoming reminder `Completed` immediately cancels its scheduled notification (`reminder-${id}`).
6. **Deletion / expiry cleanup:** Reconciliation cancels any `reminder-*` notification that is missing from `GET /reminders/`, completed, outgoing, or expired.
7. **Sign-out cleanup:** Signing out cancels all `reminder-*` scheduled notifications while leaving unrelated notifications untouched.
8. **Non-Android no-op:** Web and iOS skip all scheduling, channel, listener, and cancellation calls without errors.

---

## Behavioral Requirements (EARS)

- **`REQ-006-01`:** IF `due_date - now > 24h`, WHEN computing the local trigger time, the app SHALL schedule for `due_date - 24h`.
- **`REQ-006-02`:** IF `1h < due_date - now <= 24h`, WHEN computing the local trigger time, the app SHALL schedule for `due_date - 1h`.
- **`REQ-006-03`:** IF `0 < due_date - now <= 1h`, WHEN computing the local trigger time, the app SHALL schedule for `due_date`.
- **`REQ-006-04`:** IF `due_date - now <= 0` OR `due_date` is unparseable, WHEN computing the local trigger time, the app SHALL return `null`, skip scheduling, and cancel any stale schedule for that reminder ID.
- **`REQ-006-05`:** WHILE running on Android, WHEN notification setup or scheduling executes, the app SHALL configure channel `'reminders-level-1'` (`AndroidImportance.DEFAULT`, localized `notifications.channelName`, `lightColor: '#1E6DAC'`) while preserving the existing `'default'` channel (`FEAT-002`) unchanged.
- **`REQ-006-06`:** WHEN scheduling any active incoming reminder of severity `'Low'`, `'Medium'`, or `'High'`, the app SHALL apply the uniform Level 1 rule and localized title/body (`description.trim()` when non-empty, otherwise localized `Due: <locale date-time>`).
- **`REQ-006-07`:** WHILE authenticated on Android, WHEN a foreground notification arrives, the app SHALL ignore it immediately if `data.source === 'local_reminder'` (infinite-loop guard); otherwise it SHALL schedule directly if full fields (`reminderId`, `title`, `due_date`, `severity`) are present, or fall back to reconciling via `GET /reminders/`.
- **`REQ-006-08`:** WHILE authenticated on Android, WHEN a notification tap occurs, a cold-start notification response exists, `RootLayoutNav` mounts, `AppState` transitions to `'active'`, or the Reminders list fetch succeeds, the app SHALL reconcile incoming (`recipient_id === user.id`), non-completed, future reminders deduplicated by deterministic identifier `reminder-${id}`.
- **`REQ-006-09`:** WHEN an incoming reminder is marked completed, deleted from the backend, or past due during reconciliation, the app SHALL cancel its scheduled notification `reminder-${id}`.
- **`REQ-006-10`:** WHEN the user signs out (`signOut()`), the app SHALL cancel all scheduled notifications whose identifier starts with `'reminder-'`, leaving unrelated non-reminder notifications untouched.
- **`REQ-006-11`:** IF notification permission status is not `'granted'`, an Expo notification API throws, OR `Platform.OS !== 'android'`, WHEN any scheduling, channel, sync, or cancellation helper executes, the app SHALL safely skip/no-op and contain errors without unhandled rejections or crashes.

### Level 1 Timing Truth Table

| Remaining (`due_date - now`) | Condition Matched | Trigger Date | Offset From `now` | Ref |
| --- | --- | --- | --- | --- |
| `48h` | `remaining > 24h` | `due_date - 24h` | `24h` | `REQ-006-01` |
| `24h 1m` | `remaining > 24h` | `due_date - 24h` | `1m` | `REQ-006-01` |
| `24h` (exact) | `1h < remaining <= 24h` | `due_date - 1h` | `23h` | `REQ-006-02` |
| `5h` | `1h < remaining <= 24h` | `due_date - 1h` | `4h` | `REQ-006-02` |
| `1h 1m` | `1h < remaining <= 24h` | `due_date - 1h` | `1m` | `REQ-006-02` |
| `1h` (exact) | `0 < remaining <= 1h` | `due_date` | `1h` | `REQ-006-03` |
| `30m` | `0 < remaining <= 1h` | `due_date` | `30m` | `REQ-006-03` |
| `0m` | `remaining <= 0` | `null` (do not schedule) | — | `REQ-006-04` |
| `-5m` (past) | `remaining <= 0` | `null` (do not schedule) | — | `REQ-006-04` |
| `"not-a-date"` | `NaN` | `null` (do not schedule) | — | `REQ-006-04` |

---

## API & Data Contract

- **Backend Endpoints (via `services/api.ts`):**
  - `GET /reminders/` → returns `SchedulableReminder[]`. Note: **`GET /reminders/:id` does not exist** in `remind-anyone-be-fastapi`; always fetch the list and filter client-side.
  - `PUT /reminders/:id` (body `{ status: 'Completed' }`) → upon success, triggers cancellation of `reminder-${id}`.
- **Logical Entity (`SchedulableReminder`):** `id: number`, `title: string`, `description?: string`, `due_date: string` (ISO-8601), `severity: 'Low' | 'Medium' | 'High'`, `status: 'Created' | 'Completed'`, `creator_id: number`, `recipient_id: number`.
- **Push Payload Contract:** Current backend sends `{ reminderId: number }`. Forward-compatible optional fields: `title`, `description`, `due_date`, `severity`.
- **Local Schedule Identity & Metadata:** Deterministic identifier `reminder-${id}`, channel `'reminders-level-1'`, content `data` containing `{ reminderId, source: 'local_reminder', severity }`, structured `DATE` trigger.
- **Local Storage:** Zero new keys in `utils/storage.ts`. Scheduled state lives solely in Expo's Android scheduled notification store.

---

## UI, Platform (Web vs Android) & i18n Impact

- **UI / Styling:** No layout or component changes; `'reminders-level-1'` uses `#1E6DAC` `lightColor` per `STYLE-RULES.md`.
- **Platform:** Full behavior on Android (`Platform.OS === 'android'`); strict early-return no-ops on Web and iOS to avoid `UnavailabilityError`.
- **Localization (`i18n/en.json`, `i18n/pl.json`):**

| Key | EN | PL |
| --- | --- | --- |
| `notifications.channelName` | `"Reminder Alerts"` | `"Alerty przypomnień"` |
| `notifications.localTitle` | `"Reminder: {{title}}"` | `"Przypomnienie: {{title}}"` |
| `notifications.localBodyDue` | `"Due: {{time}}"` | `"Termin: {{time}}"` |

- **Privacy / GDPR:** Reuses existing notification permission (`FEAT-002`). No contacts access (`READ_CONTACTS` / `expo-contacts`), no new server-side collection, and no changes to `public/privacy/` or `public/delete-account/`.

---

## Verification Checklist

- [x] All EARS requirements `REQ-006-01` – `REQ-006-11` and all 10 truth-table rows pass.
- [x] `i18n/en.json` and `i18n/pl.json` match across all 3 `notifications.*` keys.
- [x] `npx tsc --noEmit` and `npm run lint` pass with no new errors.
- [x] Zero diff on `package.json`, `package-lock.json`, and `android/`.
- [x] All scenarios `TC-00` – `TC-12` executed per [`TEST-006`](../tests/006-android-local-notification-scheduling-emulator-tests.md) (`TC-00` – `TC-12` passed on `pixel_34` / API 34 + Web static export of all 16 routes; note: live interactive Web browser console check, dark/light theme visual QA, and physical-device push were not separately executed).
- [x] No secrets or untracked credentials introduced.
