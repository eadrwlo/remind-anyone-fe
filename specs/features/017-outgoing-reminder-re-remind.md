# Feature Spec: Outgoing Reminder Re-Remind (Nudge)

## Metadata

- **Feature ID:** `FEAT-017`
- **Status:** `Implemented`
- **Owner:** `remind-anyone-fe` + `remind-anyone-be-fastapi`
- **Last Updated:** `2026-12-25`

---

## Goal & Non-Goals

### Goal
Allow the sender of an active reminder on the **Outgoing** tab to re-notify ("Remind again") the recipient with one tap, delivering an immediate push notification to the recipient's device while preventing accidental spam via a server-enforced cooldown.

### Non-Goals
- Re-reminding completed reminders (`status === 'Completed'`).
- Re-reminding on the Incoming tab (only the reminder creator can nudge the recipient).
- Custom nudge message text (uses the reminder's existing title/severity).

---

## Backend Analysis: Why a New Endpoint Is Needed

Auditing `../remind-anyone-be-fastapi/app/reminders/router.py` and `utils/backgroundNotificationPayload.ts`:
1. **`PUT /reminders/{id}`** sends a headless data push with `type: "reminder_updated"` (without `creatorUsername`). On the client (`backgroundNotificationPayload.ts`), `announce` is only `true` for `type === "reminder_created"`, so `PUT` silently reschedules alarms **without ringing/announcing** to the recipient. It also lacks `Completed` guardrails and cooldown tracking.
2. **`POST /reminders/`** creates a duplicate database row and clutters both users' lists.

Therefore, a dedicated **`POST /reminders/{reminder_id}/remind`** endpoint is the cleanest, safest contract.

---

## User Flows

1. **Happy path — Sender re-reminds an active Outgoing reminder:**
   - User is on the **Outgoing** tab viewing an active (`status === 'Created'`) reminder card.
   - Footer left shows a solid cobalt-blue (`#1E6DAC`) pill button with a ringing-bell icon (`notifications-active` / `bell.and.waves.left.and.right`) and label **`Remind again`** (PL: **`Przypomnij`**).
   - User taps **`Remind again`**.
   - App triggers light haptic feedback (native) and calls `POST /reminders/${id}/remind`.
   - Backend validates ownership, active status, and cooldown, updates `last_reminded_at = now()`, dispatches an Expo high-priority data push (`type: "reminder_nudged"`) to the recipient, and returns the updated `ReminderRead`.
   - The button transitions into a muted cooldown pill showing **`✓ Reminded just now`** / **`✓ Reminded 3m ago`** (disabled until cooldown expires).
2. **Recipient receives the re-remind push (Android):**
   - `BACKGROUND_NOTIFICATION_TASK` parses `type: "reminder_nudged"`.
   - Immediately posts a local notification on the reminder's severity channel (`High` uses high-priority channel + red accent) with title `"Reminder nudge from {{username}}"` (PL: `"Przypomnienie od {{username}}"`) and body `{{title}}`, and emits a list refresh event.
3. **Cooldown / Error edge cases:**
   - If the user taps while within the server cooldown window (e.g., from another device), backend returns `429 Too Many Requests` with `retry_after_seconds`; frontend updates local cooldown state and shows a subtle non-blocking message.
   - If the recipient completed the reminder right before the tap, backend returns `409 Conflict` (or `400`); frontend refreshes the reminder list so the card moves to `Done`.
   - If the network request fails, button reverts to enabled state and shows a brief alert/error message.

---

## Acceptance Criteria

- **Given** an active Outgoing reminder (`creator_id === user.id` and `status === 'Created'`) not in cooldown
  **When** rendered on the Outgoing tab
  **Then** it displays an enabled cobalt-blue pill button (`testID="reminder-reremind-${id}"`) with ringing-bell icon and localized label (`Remind again` / `Przypomnij`).

- **Given** a completed Outgoing reminder (`status === 'Completed'`) or any Incoming reminder
  **When** rendered
  **Then** the `Remind again` button is NOT displayed.

- **Given** the user taps `Remind again` on an active Outgoing reminder
  **When** `POST /reminders/${id}/remind` succeeds (`200 OK`)
  **Then** `last_reminded_at` is updated in state and the button transitions to a disabled muted pill showing the elapsed time since the nudge (e.g., `Reminded just now` / `Reminded 3m ago`) until the cooldown window (default 5 minutes / 300s) expires.

- **Given** the recipient's Android device receives an Expo data push with `type: "reminder_nudged"`
  **When** `parseBackgroundNotificationPayload` and `BACKGROUND_NOTIFICATION_TASK` process it
  **Then** an immediate audible notification is displayed with the localized nudge title and the reminder's title as body (respecting `High` severity channel/color), without duplicating scheduled future alarms.

- **Given** `POST /reminders/${id}/remind` returns `409` (already completed)
  **When** handled by the frontend
  **Then** the frontend refreshes `GET /reminders/` so the reminder moves into the `Done` section.

---

## API & Data Contract

### Backend (`remind-anyone-be-fastapi`)
- **Model change (`app/reminders/models.py`):**
  - Add nullable column `last_reminded_at: Optional[datetime] = Field(default=None, sa_column=Column(DateTime(timezone=True), nullable=True))` to `Reminder` and `ReminderRead`.
  - Postgres migration: `ALTER TABLE reminder ADD COLUMN IF NOT EXISTS last_reminded_at TIMESTAMPTZ;`
- **New endpoint (`app/reminders/router.py`):**
  - `POST /reminders/{reminder_id}/remind`
  - **Auth:** Bearer JWT (`get_current_user`).
  - **Checks:**
    - `404` if reminder not found.
    - `403` if `reminder.creator_id != current_user.id`.
    - `409` if `reminder.status == ReminderStatus.Completed`.
    - `429` if `reminder.last_reminded_at` is within `REMIND_COOLDOWN_SECONDS` (default `300`, i.e., 5 minutes; header `Retry-After` + JSON detail).
  - **Side effects:**
    - Sets `reminder.last_reminded_at = datetime.now(timezone.utc)` and commits.
    - Calls `_send_expo_data_push(recipient, _build_reminder_push_data("reminder_nudged", reminder, creator_username=current_user.username))`.
  - **Response (`200 OK`):** `ReminderRead` (including updated `last_reminded_at`).

### Frontend (`remind-anyone-fe`)
- **Reminder Type (`app/(tabs)/index.tsx`):** Add `last_reminded_at?: string | null;`.
- **Push Payload (`utils/backgroundNotificationPayload.ts`):** Recognize `type === 'reminder_nudged'` as `{ kind: 'nudge', reminder, creatorUsername }` (or `upsert` with `announceKind: 'nudge'`).
- **Cooldown constant:** `REMIND_COOLDOWN_MS = 5 * 60 * 1000` (5 minutes), evaluated against `last_reminded_at`.

---

## UI, Platform (Web vs Android) & i18n Impact

- **UI / Styling:**
  - Icon mapping in `components/ui/icon-symbol.tsx`: `'bell.and.waves.left.and.right': 'notifications-active'`.
  - Active button: `backgroundColor: colors.accentSolid` (`#1E6DAC`), `color: colors.paper`, `borderRadius: radius.pill`.
  - Cooldown state: `backgroundColor: colors.surface`, `color: colors.textMuted`, `borderWidth: 1`, `borderColor: colors.border`.
- **Web vs Android:**
  - Triggering re-remind works identically on both Web and Android (HTTP `POST`).
  - Haptic feedback guarded with `Platform.OS !== 'web'`.
  - Receiving push nudge works on Android via `BACKGROUND_NOTIFICATION_TASK` (and foreground listener refreshes list).
- **Localization (`i18n`):** Add matching keys in `i18n/en.json` and `i18n/pl.json`:
  - `reminders.remindAgain` (`"Remind again"` / `"Przypomnij"`)
  - `reminders.reminding` (`"Sending..."` / `"Wysyłanie..."`)
  - `reminders.remindedJustNow` (`"Reminded just now"` / `"Przypomniano przed chwilą"`)
  - `reminders.remindedAgoMinutes` (`"Reminded {{count}}m ago"` / `"Przypomniano {{count}} min temu"`)
  - `reminders.remindCooldownError` (`"Already reminded recently. Try again in a few minutes."` / `"Niedawno wysłano przypomnienie. Spróbuj ponownie za kilka minut."`)
  - `reminders.remindFailedError` (`"Failed to send reminder. Please try again."` / `"Nie udało się wysłać przypomnienia. Spróbuj ponownie."`)
  - `notifications.nudgeTitle` (`"Reminder nudge from {{username}}"` / `"Przypomnienie od {{username}}"`)
  - `notifications.nudgeTitleFallback` (`"Reminder nudge"` / `"Przypomnienie"`)
- **Privacy / GDPR:** Uses existing Expo Push Token and reminder relationship; no new permissions or personal data collected.

---

## Verification Checklist

- [ ] Backend unit tests (`tests/test_reminders.py` / `tests/test_notifications.py`) cover `200`, `403`, `404`, `409`, `429`, and `reminder_nudged` push payload.
- [ ] Frontend unit tests cover `reminder_nudged` payload parsing and cooldown calculation.
- [ ] `i18n/en.json` and `i18n/pl.json` have matching keys for all new copy.
- [ ] Light and dark themes verified on Web and Android.
- [ ] `npx tsc --noEmit` passes with zero errors.
- [ ] No secrets or untracked credentials introduced.
