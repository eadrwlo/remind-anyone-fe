# Feature Spec: Reminder "In Progress" Status & Sender Status Notifications

## Metadata

- **Feature ID:** `FEAT-025`
- **Status:** `Implemented`
- **Owner:** `Frontend (Expo) + Backend (FastAPI)`
- **Last Updated:** `2026-12-28`
- **Builds On:** `FEAT-002` ([`002-reminders-and-notifications.md`](./002-reminders-and-notifications.md)), `FEAT-013` ([`013-notification-reliability-and-alarm-future.md`](./013-notification-reliability-and-alarm-future.md)), `FEAT-015` ([`015-foreground-reminder-push-refresh.md`](./015-foreground-reminder-push-refresh.md))
- **Technical Plan:** [`plans/025-in-progress-status-and-sender-notifications.md`](../../plans/025-in-progress-status-and-sender-notifications.md)

---

## Goal & Non-Goals

### Goal
Give the **receiver** a way to mark an active reminder as **In Progress** (signaling they are actively working on it), and notify the **sender** via high-priority hybrid push + automatic list refresh whenever the receiver sets a reminder to **In Progress** or **Completed**.

### Non-Goals
- No changes to the active reminder quota rules (`InProgress` reminders remain active and count toward the quota until marked `Completed`).
- No new device permissions (e.g., `READ_CONTACTS` remains strictly prohibited per `CONSTITUTION.md`).
- No custom audio streams or full-screen alarms for sender status updates (uses the standard `'default'` notification channel).
- No changes to `Low` / `Medium` / `High` pre-due local alarm cadence for the receiver while status is `InProgress` (alarms are only cancelled when `Completed` or deleted).

---

## User Flows (Proposal A)

1. **Receiver marks reminder as In Progress:**
   - Receiver opens the **Received** tab and sees an active reminder (`status === 'Created'`).
   - Receiver taps the compact cobalt-outline `[▶ Start]` action pill (`testID: reminder-start-${id}`) on the bottom actions row immediately after `[✓ Mark as done]` (`[✓ Zakończ]`), with `[📷 Proof]` (`[📷 Dowód]`) on the right.
   - Frontend calls `PUT /reminders/{id}` with `{ status: 'InProgress' }`.
   - Card updates: `[▶ Start]` disappears, and an inline cobalt pill `● In progress` (PL: `● W trakcie`, `testID: reminder-in-progress-badge-${id}`) renders inside `dueRow` right next to `dueInfo.label`. `[✓ Mark as done]` and `[📷 Proof]` remain available.
   - Backend sends a high-priority hybrid push (`notification` + `data`) to the **sender** (`creator_id`).
2. **Sender is notified of In Progress:**
   - Sender's device receives the hybrid push (`title`: `"<username> started your reminder"`, `body`: `<reminder.title>`, `data.type: "reminder_in_progress"`).
   - If the sender's app is open or resumed, `emitRemindersRefresh()` updates the **Sent** tab so the card displays the inline cobalt pill `● In progress` (`testID: reminder-in-progress-badge-${id}`) next to `dueInfo.label`.
3. **Receiver marks reminder as Completed (from `Created` or `InProgress`):**
   - Receiver taps **Done** (or completes with proof photo) → `PUT /reminders/{id}` with `{ status: 'Completed' }`.
   - Backend guards against reverting completed reminders (`400 Cannot revert a completed reminder`).
   - Receiver's local `AlarmManager` notifications for that reminder are cancelled.
   - Backend sends a high-priority hybrid push (`notification` + `data`, `data.type: "reminder_completed"`) to the **sender** (`creator_id`), plus a silent `data`-only `"reminder_updated"` push to `recipient_id`.
   - Sender receives the completion notification and their **Sent** tab refreshes to move the reminder to the **Done** accordion (showing any `completion_photo` proof).

---

## Acceptance Criteria

- **Given** a received reminder with `status === 'Created'`
  **When** the receiver taps `[▶ Start]` (`testID="reminder-start-${id}"`)
  **Then** `PUT /reminders/{id}` is called with `{ status: 'InProgress' }`, the card displays the inline cobalt pill `● In progress` (`testID="reminder-in-progress-badge-${id}"`) in `dueRow`, the `[▶ Start]` button is hidden, and local alarms remain active.

- **Given** a receiver transitions a reminder from `Created` to `InProgress`
  **When** `PUT /reminders/{id}` commits on the backend
  **Then** the backend sends a single high-priority hybrid (`notification` + `data`, `hasDisplayNotification: true`) Expo push to `creator_id` (`type: "reminder_in_progress"`), and does **not** send a duplicate banner to `recipient_id`.

- **Given** a receiver transitions a reminder from `Created` or `InProgress` to `Completed`
  **When** `PUT /reminders/{id}` commits on the backend
  **Then** the backend sends a single high-priority hybrid (`notification` + `data`, `hasDisplayNotification: true`) Expo push to `creator_id` (`type: "reminder_completed"`), and sends a silent `data`-only `"reminder_updated"` push to `recipient_id`.

- **Given** the sender's Android device receives `reminder_in_progress` or `reminder_completed`
  **When** handled in foreground (`handleIncomingPushNotificationAsync`) or background (`BACKGROUND_NOTIFICATION_TASK`)
  **Then** the app emits `emitRemindersRefresh()` to refresh the list, does **not** post a duplicate local banner (`announce: false`), and does **not** schedule local `AlarmManager` reminder slots for the sender.

- **Given** the sender attempts to set `status: 'InProgress'` on their own outgoing reminder, or anyone attempts to revert a `Completed` reminder
  **When** `PUT /reminders/{id}` is called
  **Then** the backend rejects with `403 Only recipient can update status` or `400 Cannot revert a completed reminder`.

---

## API & Data Contract

- **Backend Enum (`app/reminders/models.py`):**
  - `ReminderStatus`: `"Created" | "InProgress" | "Completed"`
  - PostgreSQL startup DDL (`app/core/database.py`): `ALTER TYPE reminderstatus ADD VALUE IF NOT EXISTS 'InProgress';`
- **Endpoint (`PUT /reminders/{reminder_id}`):**
  - Request: `{ "status": "InProgress" }` (or `"Completed"`) — allowed only for `recipient_id`.
  - Guards: `400 Cannot revert a completed reminder` if `reminder.status == Completed` and incoming is not `Completed`.
- **Expo Push Payloads (`app/reminders/router.py`):**
  - To `creator_id` on status change to `InProgress`:
    - `title`: `f"{recipient_username} started your reminder"` (fallback `"Reminder in progress"`)
    - `body`: `reminder.title`
    - `sound`: `"default"`, `channelId`: `"default"`, `priority`: `"high"`
    - `data`: `{ "type": "reminder_in_progress", "reminderId": ..., "status": "InProgress", "hasDisplayNotification": True, ... }`
  - To `creator_id` on status change to `Completed`:
    - `title`: `f"{recipient_username} completed your reminder"` (fallback `"Reminder completed"`)
    - `body`: `reminder.title`
    - `sound`: `"default"`, `channelId`: `"default"`, `priority`: `"high"`
    - `data`: `{ "type": "reminder_completed", "reminderId": ..., "status": "Completed", "hasDisplayNotification": True, ... }`

---

## UI, Platform (Web vs Android) & i18n Impact (Proposal A)

- **UI / Styling (`STYLE-RULES.md`):**
  - **Start Action Button:** Compact cobalt-outline pill `[▶ Start]` (`testID: reminder-start-${id}`) on bottom actions row right after `[✓ Mark as done]` / `[✓ Zakończ]`, with `[📷 Proof]` / `[📷 Dowód]` on the right.
  - **In Progress Badge:** Inline cobalt pill `● In progress` / `● W trakcie` (`testID: reminder-in-progress-badge-${id}`) rendering inside `dueRow` right next to `dueInfo.label` on both Incoming (`Received`) and Outgoing (`Sent`) cards.
- **Web vs Android:**
  - Web and Android both support setting `InProgress` and viewing the inline badge on **Sent** and **Received** tabs.
- **Localization (`i18n/en.json`, `i18n/pl.json`):**
  - `reminders.markInProgress`: `"Start"` / `"Zacznij"`
  - `reminders.statusInProgress`: `"In progress"` / `"W trakcie"`
- **Test IDs:**
  - `reminder-start-${id}`
  - `reminder-in-progress-badge-${id}`

---

## Verification Checklist

- [ ] Backend `pytest` passes for `InProgress` transitions, `403` / `400` guards, and push notifications.
- [ ] Frontend `npx tsc --noEmit` and unit tests pass.
- [ ] Dual-emulator E2E QA (`pixel_34` and `galaxy_s25_34`) passes.
