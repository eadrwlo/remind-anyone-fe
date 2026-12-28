# Feature Spec: Distinct Android Notification Coloring for `In Progress` & `Completed`

## Metadata

- **Feature ID:** `FEAT-026`
- **Status:** `Approved`
- **Owner:** `Frontend (Expo / Android) + Backend (FastAPI)`
- **Last Updated:** `2026-12-28`
- **Builds On:** `FEAT-012` ([`012-high-priority-notification-escalation.md`](./012-high-priority-notification-escalation.md)), `FEAT-025` ([`025-in-progress-status-and-sender-notifications.md`](./025-in-progress-status-and-sender-notifications.md))
- **Technical Plan:** [`plans/026-status-notification-coloring.md`](../../plans/026-status-notification-coloring.md)

---

## Goal & Non-Goals

### Goal
Ensure Android sender status-update notifications (`reminder_in_progress` and `reminder_completed`) look and feel calm, positive, and visually distinct from urgent High-priority reminder alerts—even when the underlying reminder has `severity: "High"`—by isolating them on a dedicated Android notification channel (`reminder-status-updates`) and applying status-specific visual styling instead of Neon Red `#FF1744` urgent alert styling.

### Root Cause
1. In [`plugins/withAndroidNotificationCategory.js`](../../plugins/withAndroidNotificationCategory.js) (`ReminderPresentationDelegate.kt` lines 77–80), `isHighSeverity` evaluates:
   ```kotlin
   (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O &&
       androidNotification.channelId == "reminders-level-3-v2") ||
       body?.optString("severity") == "High"
   ```
   Because backend push payloads (`_build_reminder_push_data` in `remind-anyone-be-fastapi/app/reminders/router.py`) include `"severity": "High"` for High-priority reminders, sender notifications of type `reminder_in_progress` and `reminder_completed` trigger `applyHighSeverityStyling(...)`, rendering the Neon Red `#FF1744` 4dp left bar, `#FF1744` title, and `!` urgent alert badge.
2. Backend hybrid pushes (`_build_reminder_push_notification` and `_send_expo_data_push` in `remind-anyone-be-fastapi/app/reminders/router.py`) currently send `channelId: "default"` (which maps to `AndroidImportance.MAX` in `services/notifications.ts`) and omit a top-level Expo `"color"` attribute.

### Non-Goals
- Changing the Neon Red `#FF1744` `!` urgent visual treatment for High-severity reminder alerts (`reminder_created`, `reminder_nudged`, or local `reminders-level-3-v2` due/overdue reminders).
- Changing push copy, recipient rules, or active reminder status transitions introduced in `FEAT-025`.
- Modifying Web push/UI behavior (Web has no native Android notification shade).
- Requesting any new device permissions (e.g., `READ_CONTACTS` remains strictly prohibited).

---

## User Flows

1. **High-priority reminder alert (Unchanged Reference):**
   - A receiver gets a High-severity reminder (`reminders-level-3-v2` local alarm or `reminder_created` / `reminder_nudged` push with `severity: "High"`).
   - Android renders the existing urgent Neon Red `#FF1744` 4dp left accent bar, bold `#FF1744` title, and 40px circular `#FF1744` `!` badge with soft red glow, plus strong urgent vibration.
2. **Sender receives `In Progress` notification:**
   - Receiver taps **Start** on a reminder (including a `High` severity reminder).
   - Backend dispatches a hybrid push (`data.type = "reminder_in_progress"`) on `channelId: "reminder-status-updates"` with the selected status `"color"`.
   - Sender's Android device delivers the notification on the calmer `reminder-status-updates` channel (no urgent High-priority vibration pattern) and renders the selected `In Progress` visual treatment (distinct from `#FF1744` urgent red).
3. **Sender receives `Completed` notification:**
   - Receiver taps **Done** on a reminder (including a `High` severity reminder).
   - Backend dispatches a hybrid push (`data.type = "reminder_completed"`) on `channelId: "reminder-status-updates"` with the selected completion `"color"`.
   - Sender's Android device delivers the notification on `reminder-status-updates` and renders the selected `Completed` visual treatment (distinct from `#FF1744` urgent red).

---

## EARS Requirements

- **REQ-026-01 (Event-driven — Urgent Style Exclusion):** When `ReminderPresentationDelegate.createNotification` processes a notification whose JSON `body` contains `type == "reminder_in_progress"` or `type == "reminder_completed"`, the system shall exclude it from `isHighSeverity` and shall not invoke `applyHighSeverityStyling` even when `severity == "High"`.
- **REQ-026-02 (State/Config — Dedicated Status Channel):** While configuring Android notification channels in `services/notifications.ts`, the system shall register a dedicated channel with ID `reminder-status-updates`, localized name `notifications.channelNameStatusUpdates`, `AndroidImportance.DEFAULT` (or `HIGH` without urgent alarm vibration), and shall not attach `HIGH_REMINDER_VIBRATION_PATTERN` (`[0, 500, 200, 500, 200, 800]`).
- **REQ-026-03 (Event-driven — Backend Push Visual Badges via `richContent.image`):** When sending Expo hybrid push notifications in `app/reminders/router.py`, the backend shall preserve `FEAT-013` Track 3 hybrid delivery (so Google Play Services renders notifications even when backgrounded, killed, or frozen on Samsung One UI), omit the no-op Expo Push `"color"` field, set `channelId` to `"reminder-status-updates"` for `reminder_in_progress` / `reminder_completed`, and include `richContent: { "image": "https://remindanyone.web.app/notifications/<asset>.png" }` for:
  - `reminder_in_progress` → `status-in-progress.png` (regardless of reminder severity)
  - `reminder_completed` → `status-completed.png` (regardless of reminder severity)
  - `reminder_created` / `reminder_nudged` with `severity == "High"` → `priority-high.png`
  - `Low` / `Medium` `reminder_created` / `reminder_nudged` → no `richContent`
- **REQ-026-04 (Event-driven — Native Status Presentation & Dark-Mode Contrast):** When `ReminderPresentationDelegate.createNotification` receives a `reminder_in_progress` or `reminder_completed` notification on Android `N+`, the system shall apply the approved Alternative 4 status styling corresponding to `type` with dark-mode-safe title text (`?android:attr/textColorPrimary` in custom RemoteViews layouts and no hardcoded `#111827` `ForegroundColorSpan`), and fall back cleanly to standard Android notification presentation if custom view recovery fails.
- **REQ-026-05 (Ubiquitous — Urgent Alert Preservation):** The system shall preserve existing Neon Red (`#FF1744`) title, 4dp left bar, `!` badge, and `reminders-level-3-v2` vibration for `High` severity reminder alerts (`reminder_created`, `reminder_nudged`, and `local_reminder`).

---

## Acceptance Criteria

- **Given** a reminder with `severity === "High"`
  **When** the receiver marks it `InProgress` and the sender receives the `reminder_in_progress` push on Android
  **Then** the notification is delivered on channel `reminder-status-updates` (not `default` or `reminders-level-3-v2`), does not use Neon Red `#FF1744` or the `!` urgent badge, and renders the approved `In Progress` visual style.

- **Given** a reminder with `severity === "High"`
  **When** the receiver marks it `Completed` and the sender receives the `reminder_completed` push on Android
  **Then** the notification is delivered on channel `reminder-status-updates`, does not use Neon Red `#FF1744` or the `!` urgent badge, and renders the approved `Completed` visual style.

- **Given** a reminder with `severity === "High"`
  **When** the receiver receives a `reminder_created`, `reminder_nudged`, or local `reminders-level-3-v2` alert
  **Then** the notification retains the unchanged `#FF1744` Neon Red 4dp left bar, `#FF1744` bold title, and `#FF1744` `!` circular badge.

- **Given** the user's device language is English or Polish
  **When** Android registers notification channels in `ensureReminderNotificationChannelsAsync`
  **Then** `reminder-status-updates` displays the localized channel name from `i18n/en.json` or `i18n/pl.json` under Android system notification settings.

---

## Visual Coloring Alternatives

Four visual design alternatives have been rendered against the unchanged High-priority urgent card (`#FF1744` reference). Alternative 4 is the combined selection proposed for approval:

1. **Alternative 1 — In-App Semantic Match (`feat-026-notif-alt-1.png`):**
   - *In Progress:* 4dp `#1E6DAC` cobalt left bar, `#1E6DAC` bold title, 40px circular `#1E6DAC` `▶` play badge with soft blue glow.
   - *Completed:* 4dp `#15803D` forest green left bar, `#15803D` bold title, 40px circular `#15803D` `✓` checkmark badge with soft green glow.
   - *Backend `"color"`:* `#1E6DAC` / `#15803D`.
2. **Alternative 2 — Calm Dark Title + Colored Bar & Micro-Chip (`feat-026-notif-alt-2.png`):**
   - Reserves colored title text strictly for urgent `#FF1744` High reminders.
   - *In Progress:* 4dp `#0284C7` sky-cyan left bar, `#E0F2FE` / `#0369A1` `"IN PROGRESS"` micro-chip, dark `#111827` bold title, 40px circular `#0284C7` `▶` badge.
   - *Completed:* 4dp `#059669` emerald left bar, `#DCFCE7` / `#15803D` `"DONE"` micro-chip, dark `#111827` bold title, 40px circular `#059669` `✓` badge.
   - *Backend `"color"`:* `#0284C7` / `#059669`.
3. **Alternative 3 — Minimal Badge-Only, Zero Left Bar on Status Updates (`feat-026-notif-alt-3.png`):**
   - Reserves both the 4dp left bar and colored title text exclusively for urgent `#FF1744` High reminders.
   - *In Progress:* No left bar, dark `#111827` bold title, soft indigo `#EEF2FF` circular badge with `#4F46E5` `▶` icon.
   - *Completed:* No left bar, dark `#111827` bold title, soft green `#DCFCE7` circular badge with `#15803D` `✓` checkmark icon.
   - *Backend `"color"`:* `#4F46E5` / `#15803D`.
4. **Alternative 4 — Combination of Alternatives 2 and 3 (`feat-026-notif-alt-4.png`):**
   - Preserves the unchanged `#FF1744` urgent reference card with 4dp left bar, red bold title, and `!` badge.
   - Reserves both the 4dp left bar and colored title text exclusively for urgent `#FF1744` High reminders (from Alternative 3).
   - *In Progress:* No left bar, dark `#111827` bold title, soft cyan `#E0F2FE` `"IN PROGRESS"` / `W TRAKCIE` micro-chip, and 40px circular `#0284C7` `▶` badge inside a colored blue ring (chip and badge colors from Alternative 2).
   - *Completed:* No left bar, dark `#111827` bold title, soft green `#DCFCE7` `"DONE"` / `ZROBIONE` micro-chip, and 40px circular `#059669` `✓` badge inside a colored green ring (chip and badge colors from Alternative 2).
   - *Backend `"color"`:* `#0284C7` / `#059669`.

---

## API & Data Contract

- **Expo Push Message (`remind-anyone-be-fastapi/app/reminders/router.py`):**
  - Hybrid push (`FEAT-013` Track 3) is preserved so notifications deliver reliably when the app is backgrounded, killed, or frozen by Samsung One UI App Freezer; Google Play Services renders `richContent.image` natively without waking the app.
  - `_build_reminder_push_notification(...)` returns `channelId: "reminder-status-updates"` for `event_type in ("reminder_in_progress", "reminder_completed")`, keeps `channelId: "reminders-level-3-v2"` for High `reminder_created` / `reminder_nudged`, omits the no-op Expo Push `"color"` field, and sets `richContent: { "image": "https://remindanyone.web.app/notifications/<asset>.png" }`:
    - `reminder_in_progress` → `status-in-progress.png`
    - `reminder_completed` → `status-completed.png`
    - `reminder_created` / `reminder_nudged` (`severity == "High"`) → `priority-high.png`
    - `reminder_created` / `reminder_nudged` (`Low` / `Medium`) → no `richContent`
  - `_send_expo_data_push(...)` forwards `"richContent"` alongside `"title"`, `"body"`, and `"channelId"` in the Expo Push API JSON payload.
  - `data` payload continues to carry `"type": "reminder_in_progress" | "reminder_completed"` and `"severity"` so `ReminderPresentationDelegate.kt` can inspect `body?.optString("type")` reliably in the foreground.
- **Android Channel (`services/notifications.ts`):**
  - Export `REMINDER_STATUS_UPDATES_CHANNEL_ID = 'reminder-status-updates'`.
  - Register inside `ensureReminderNotificationChannelsAsync()` with `importance: Notifications.AndroidImportance.DEFAULT`, `lightColor: '#1E6DAC'`, and standard default vibration (never `HIGH_REMINDER_VIBRATION_PATTERN`).

---

## UI, Platform (Web vs Android) & i18n Impact

- **UI / Styling:** Preserves `#1E6DAC` brand cobalt alignment (`STYLE-RULES.md`) and reserves `#FF1744` urgent red solely for High-severity reminder alerts.
- **Web vs Android:** Android-only native `Notification` styling and channel configuration (`plugins/withAndroidNotificationCategory.js`, `services/notifications.ts`). Web build and reminder cards remain unchanged.
- **Localization (`i18n`):** Add matching key to both `i18n/en.json` and `i18n/pl.json` under `"notifications"`:
  - `i18n/en.json`: `"channelNameStatusUpdates": "Reminder Status Updates"`
  - `i18n/pl.json`: `"channelNameStatusUpdates": "Aktualizacje statusu przypomnień"`
- **Status micro-chip copy:** Add matching keys under `"notifications"`:
  - `i18n/en.json`: `"statusChipInProgress": "IN PROGRESS"`, `"statusChipDone": "DONE"`
  - `i18n/pl.json`: `"statusChipInProgress": "W TRAKCIE"`, `"statusChipDone": "ZROBIONE"`
- **Privacy / GDPR:** No new permissions requested; `READ_CONTACTS` / `expo-contacts` remains absent. Push payloads contain only existing reminder title, IDs, status, and `actorUsername`. No impact on `public/privacy/` or `public/delete-account/`.

---

## Verification & Test Strategy

- [ ] **TypeScript:** `npx tsc --noEmit` passes with zero errors.
- [ ] **Frontend Unit Tests:** Verify `ensureReminderNotificationChannelsAsync()` configures `reminder-status-updates` without `HIGH_REMINDER_VIBRATION_PATTERN`, and `withAndroidNotificationCategory.js` generates Kotlin code that excludes `reminder_in_progress` and `reminder_completed` from `isHighSeverity`.
- [ ] **Backend Unit Tests (`pytest`):** Verify `_build_reminder_push_notification` and `_send_expo_data_push` emit `channelId: "reminder-status-updates"` and expected `richContent.image` URLs for `reminder_in_progress`, `reminder_completed`, and High `reminder_created` / `reminder_nudged`, omit `"color"`, and omit `richContent` for Low/Medium created/nudged and data-only pushes.
- [ ] **Static Badge Assets:** Verify `public/notifications/status-in-progress.png`, `public/notifications/status-completed.png`, and `public/notifications/priority-high.png` exist, are crisp 256×256 transparent PNGs (< 20 KB each), and match the color palette.
- [ ] **Dark-Mode Title Contrast:** Verify `status_notification_title` uses `?android:attr/textColorPrimary` and `applyStatusUpdateStyling` does not force `#111827` via `ForegroundColorSpan`.
- [ ] **i18n Parity:** Verify `notifications.channelNameStatusUpdates`, `notifications.statusChipInProgress`, and `notifications.statusChipDone` exist in both `i18n/en.json` and `i18n/pl.json`.
- [ ] **Dual-Emulator Android Verification (`pixel_34` & `galaxy_s25_34`):** Build native Android client (`expo prebuild`), trigger `High` severity reminder creation + `InProgress` + `Completed` across two accounts, capture notification shade screenshots on emulator, and confirm High alert stays `#FF1744` `!` while `In Progress` and `Completed` match the selected mockup.
