# Feature Spec: New Reminder Date & Time Picker UX Overhaul

## Metadata

- **Feature ID:** `FEAT-027`
- **Status:** `Approved`
- **Owner:** `Frontend (Expo)`
- **Last Updated:** `2026-12-28`
- **Builds On:** `FEAT-002` ([`002-reminders-and-notifications.md`](./002-reminders-and-notifications.md)), `FEAT-016` ([`016-reminder-card-ux-and-done-accordion.md`](./016-reminder-card-ux-and-done-accordion.md))
- **Technical Plan:** [`plans/027-create-reminder-datetime-picker-ux.md`](../../plans/027-create-reminder-datetime-picker-ux.md)

---

## Goal & Non-Goals

### Goal
Replace the slow, rigid due-date selector on the **New Reminder** screen (`app/reminders/create.tsx`) with an intuitive, fast date & time experience: smart rounded default due time (`now + 1h` rounded up to the next 5-minute mark with zero seconds), decoupled Date and Time pickers (no forced `Date → Time` modal chain), 1-tap quick preset/offset chips, and clear relative time feedback across both Android and Web.

### Non-Goals
- No backend API schema or database changes (`POST /reminders/` continues to receive `due_date` as an ISO-8601 UTC timestamp string).
- No recurring reminder schedules or repeat rules (e.g., daily/weekly recurrence).
- No changes to the reminder list card formatting (`formatReminderDueDate` in `utils/reminderFormatting.ts`) or local notification scheduling cadence (`utils/notificationSchedule.ts`).
- No new device permissions (e.g., `READ_CONTACTS` remains strictly prohibited per `specs/CONSTITUTION.md`).

---

## Problem Statement & UX Research Summary

### Current Pain Points in `app/reminders/create.tsx`
1. **Unintuitive +24h default with raw seconds:** On mount, `useEffect` executes `tomorrow.setDate(tomorrow.getDate() + 1)` on `new Date()`, defaulting `date` to tomorrow at the exact current second and millisecond (e.g., `12/29/2026, 6:29:37 PM`). Most user-to-user reminders are meant for later the same day (1–2 hours from now) or next morning, and displaying seconds in a reminder picker adds visual noise.
2. **Forced 2-modal `Date → Time` chain on Android:** Tapping the single `dateBtn` opens `@react-native-community/datetimepicker` in `mode="date"`. In `onChangeDate`, `Platform.OS === 'android'` unconditionally sets `setShowTimePicker(true)`, forcing the user through both a calendar modal and a clock modal even when they only want to change the date (or only tweak the time).
3. **Raw `date.toLocaleString()` button label:** The native button renders `date.toLocaleString()`, which includes seconds and varies inconsistently by device locale, with no relative feedback (`in 1h`, `in 2h`, etc.).
4. **No quick presets on Android or Web:** Even common offsets (`+1h`, `+2h`, `Tomorrow 09:00`, `+1d`) require opening native picker modals or manually typing into Web's `<input type="datetime-local">`.

### UX Research Takeaways (Todoist, Google Tasks, Material 3)
- **Hybrid Quick-Preset Chips + Direct Date/Time Controls:** Leading task apps (Todoist quick chips, Google Tasks scheduling sheet) reduce 80% of scheduling interactions to 1 tap (`+1h`, `+2h`, `Tomorrow 09:00`, `+1d`) while keeping full calendar and time pickers accessible in 1 tap.
- **Decoupled Date vs. Time Pickers:** Material 3 guidelines separate date selection (calendar) from time selection (clock/dial) so editing the time never forces re-confirming the date, and changing the date preserves the chosen `HH:mm` without triggering an unexpected follow-up modal.
- **Clean Minute Granularity & Relative Context:** Defaulting to clean 5-minute increments (`:00`, `:05`, ..., `:55`, `seconds = 0`, `ms = 0`) and displaying a compact relative badge (`in 1h`, `in 2h`) prevents off-by-one-minute confusion and confirms the target offset at a glance.
- **Web Parity:** Web retains the native `<input type="datetime-local">` control for keyboard/browser accessibility while gaining the exact same quick-preset/offset chips and relative feedback.

---

## Mandatory Core Requirement (`REQ-027-01`)

- **`REQ-027-01` — Smart Rounded Default Due Date:**
  - On screen mount, `CreateReminderScreen` MUST initialize `date` using a pure deterministic helper `computeDefaultDueDate(now)` (in `utils/dueDatePresets.ts`).
  - `computeDefaultDueDate(now)` MUST compute **`now + 1h`** (configurable offset, defaulting to 1 hour) **rounded up (`ceil`) to the next 5-minute mark with `seconds = 0` and `milliseconds = 0`**.
  - **Examples:**
    - `18:29:37.120` → `+1h` = `19:29:37.120` → `19:30:00.000`
    - `18:30:00.000` → `+1h` = `19:30:00.000` → `19:30:00.000` (already on a 5-minute mark with zero seconds/ms)
    - `18:30:01.000` → `+1h` = `19:30:01.000` → `19:35:00.000`
    - `23:40:10.000` → `+1h` = `00:40:10.000` (next day) → `00:45:00.000`
  - **Invariant:** `CreateReminderScreen` MUST NEVER default to tomorrow at the same timestamp (`tomorrow.setDate(tomorrow.getDate() + 1)`), and `computeDefaultDueDate(now).getTime() > now.getTime()` MUST always hold for valid `Date` inputs.

---

## UI Options (Option 4 Selected)

Four baseline-faithful UI options are described. **Option 4 is selected.** Only the `Due Date *` section changes; the surrounding `CreateReminderScreen` form, photo buttons, severity pills, friend selector, and `Send Reminder` button remain unchanged.

### Option 1 — Split `[📅 Date]` & `[🕒 Time]` Buttons + Additive Quick Chips
- **Mockup:** `feat-027-picker-opt-1.png`
- **Layout:**
  - **Top row:** Two side-by-side `#f2f2f2` (`12px` radius) buttons:
    - Left (`flex: 1.2`, `testID="create-reminder-date-btn"`): `📅 Today, 28 Dec` (opens `DateTimePicker` with `mode="date"` only).
    - Right (`flex: 0.9`, `testID="create-reminder-time-btn"`): `🕒 19:30` with a compact cobalt `#1E6DAC` `in 1h` pill (opens `DateTimePicker` with `mode="time"` only).
  - **Bottom row:** Compact single-row additive quick pills `[+1h]` `[+2h]` `[+1d]` `[Tomorrow 09:00]` (`#f2f2f2` surface, `#1E6DAC` text, subtle border).
- **Behavior:** Tapping `+1h`, `+2h`, or `+1d` adds the offset cleanly (or from `now` if current selection is in the past); tapping `Tomorrow 09:00` sets tomorrow at `09:00:00.000`.

### Option 2 — 1-Tap Preset Chips + Summary Bar with Separate `📅` & `🕒` Edit Buttons
- **Mockup:** `feat-027-picker-opt-2.png`
- **Layout:**
  - **Top row:** 4 preset pills — **`In 1h`** (active solid `#1E6DAC` cobalt with white text), alongside `In 2h`, `Tomorrow 09:00`, `In 1d` (`#f2f2f2` surface).
  - **Bottom row:** `#f2f2f2` (`12px` radius) summary bar displaying **`Today, 28 Dec • 19:30`** (`in 1 hour` muted) on the left, and two compact white bordered icon buttons `[📅]` (`testID="create-reminder-date-btn"`) and `[🕒]` (`testID="create-reminder-time-btn"`) on the right.
- **Behavior:** Presets set an absolute target relative to `now` (rounded to 5-minute marks for `In 1h` / `In 2h`) and highlight the matching active preset chip; manual `[📅]` / `[🕒]` edits clear the preset highlight if the resulting timestamp no longer matches a preset.

### Option 3 — Unified Due Card with Integrated `-30m | +1h | +3h | +1d` Multi-Tap Stepper Strip
- **Mockup:** `feat-027-picker-opt-3.png`
- **Layout:**
  - Single `#f2f2f2` (`12px` radius) container:
    - **Upper row:** Bold `Today, 28 Dec` + tappable cobalt-tinted `🕒 19:30 (in 1h)` chip (`testID="create-reminder-time-btn"`) on the left, and a compact white bordered `[📅 Calendar]` pill button (`testID="create-reminder-date-btn"`) on the right.
    - **Lower row** (separated by `1px` `rgba(10,10,10,0.08)` divider): 4 equal-width additive stepper buttons `-30m` | `+1h` | `+3h` | `+1d`.
- **Behavior:** Users can tap `+1h` or `+3h` repeatedly to step forward (`-30m` is clamped/disabled when stepping would land in the past), tap `🕒 19:30` to open the time picker directly, or tap `[📅 Calendar]` to open the date picker directly.

### Option 4 — Unified Due Card with Stacked Date/Time Pickers and Flanking `-1h` / `+1h` Controls
- **Mockup:** [feat-027-picker-opt-4.png](./feat-027-picker-opt-4.png)
- **Layout:** A single connected, rounded card. The date row is stacked directly above the time row in the center; each row centers its calendar/clock icon and date/time text. The `-1h` and `+1h` controls are connected as left/right side columns spanning the full combined height of both rows. A compact cobalt relative-time pill remains in the time row.
- **Behavior:** The date button opens only the date picker; the time button opens only the time picker. `+1h` adds one hour to the current selection (or starts from `now` when the selection is in the past); `-1h` subtracts one hour and is disabled/clamped when the result would not be in the future.

---

## Behavioral Requirements (EARS)

- **REQ-027-02 — Independent Picker Edits:** WHEN the user opens the Date control and confirms a date, the screen SHALL update only the calendar date and preserve the selected hour/minute with seconds and milliseconds set to zero; the screen SHALL NOT open the Time picker automatically.
- **REQ-027-03 — Independent Time Edit:** WHEN the user opens the Time control and confirms a time, the screen SHALL update only the hour/minute and preserve the selected calendar date with seconds and milliseconds set to zero.
- **REQ-027-04 — Hour Offset Controls:** WHEN the user taps `+1h`, the screen SHALL add one hour to the future selection, or use `now` as the base if the selection is not in the future, then clear seconds and milliseconds. WHEN the user taps `-1h`, the screen SHALL subtract one hour only if the result remains strictly in the future.
- **REQ-027-05 — Past-Date Guard:** WHILE the selected due date/time is not strictly in the future, the screen SHALL show the inline past-date error and SHALL block reminder submission.
- **REQ-027-06 — Web Editing:** WHEN the user edits the Web `datetime-local` input, the screen SHALL update the same selected due date/time state and clear seconds and milliseconds.
- **REQ-027-07 — Localized Picker Controls:** WHEN the picker is rendered in English or Polish, the screen SHALL use the matching localized date labels, relative-time text, accessibility labels, and past-date error.

### Offset Control Truth Table

| Current selection | `selection - 1h > now` | `-1h` control | `+1h` action |
|---|---:|---|---|
| Strictly future | Yes | Enabled; subtract one hour | Add one hour to selection |
| Strictly future | No | Disabled; do not modify selection | Add one hour to selection |
| Now or past | No | Disabled; do not modify selection | Add one hour to now |

## User Flows

1. **Happy Path — Default Smart Time:**
   - User opens **New Reminder** at `18:29:37`.
   - `Due Date *` automatically shows `Today, 28 Dec` and `19:30` (`in 1h`) without any modal interaction (`REQ-027-01`).
   - User fills `Title`, selects `Severity` and `Friend`, and taps **Send Reminder** → `POST /reminders/` receives `19:30:00.000` (in UTC ISO).
2. **Hour Offset Adjustment:**
   - User taps `+1h` to move the due time forward, or `-1h` to move it back when the result remains in the future.
   - The displayed date, time, and relative badge update immediately without opening a native modal.
3. **Decoupled Native Date or Time Edit (Android):**
   - User taps the **Date** trigger → `DateTimePicker` opens in `mode="date"`. User picks a future day and taps OK → `onChangeDate` updates year/month/day while preserving the existing `HH:mm` (`seconds = 0, ms = 0`), and **does NOT** auto-open the time picker.
   - User taps the **Time** trigger → `DateTimePicker` opens in `mode="time"`. User picks `HH:mm` and taps OK → `onChangeTime` updates hour/minute (`seconds = 0, ms = 0`) while preserving the existing year/month/day.
4. **Past-Time Guard:**
   - If the user picks today's date with an earlier time (or steps back into the past), `isDueDateInFuture(date)` becomes `false`, displaying `create-reminder-past-date-error` (`createReminder.alertPastDate`) inline and blocking submission with an alert if tapped.
5. **Web Parity:**
   - On `Platform.OS === 'web'`, the quick preset/stepper chips sit cleanly alongside/above `<input type="datetime-local">` and keep its `YYYY-MM-DDTHH:mm` value synchronized.

---

## Acceptance Criteria

- **Given** the user opens `CreateReminderScreen` at any local time `now` (e.g., `18:29:37`)
  **When** the screen mounts
  **Then** `date` is initialized via `computeDefaultDueDate(now)` to `now + 1h` rounded up to the next 5-minute mark with `seconds = 0, ms = 0` (`19:30:00`), never tomorrow at the same timestamp.

- **Given** the user is on Android and taps the Date trigger (`testID="create-reminder-date-btn"`)
  **When** the user confirms a date in `DateTimePicker` (`mode="date"`)
  **Then** `date` updates its calendar day while preserving the currently selected `HH:mm`, and `showTimePicker` remains `false` (no forced `Date → Time` modal chain).

- **Given** the user is on Android and taps the Time trigger (`testID="create-reminder-time-btn"`)
  **When** the user confirms a time in `DateTimePicker` (`mode="time"`)
  **Then** `date` updates its `HH:mm` (`seconds = 0, ms = 0`) while preserving the currently selected calendar day.

- **Given** the user taps `+1h` or an enabled `-1h` control on Android or Web
  **When** the offset handler runs
  **Then** the due date/time updates immediately to a clean `seconds = 0, ms = 0` timestamp, the relative hint updates, and on Web the `<input type="datetime-local">` reflects the new value.

- **Given** the selected due date/time is not strictly in the future (`!isDueDateInFuture(date)`)
  **When** the user views the form or taps `Send Reminder`
  **Then** `testID="create-reminder-past-date-error"` is visible and submission is prevented.

- **Given** both `sana` (Cinema) and `sofi` (Frontier) design styles in light and dark mode
  **When** rendering `CreateReminderScreen`
  **Then** all picker controls use `useAppTheme()` tokens (`colors.surface`, `colors.panel`, `colors.border`, `colors.accentSolid`, `colors.text`, `colors.textMuted`, `radius.input` / `radius.pill`).

---

## API & Data Contract

- **Endpoints:** No backend changes. `POST /reminders/` payload continues to send `due_date: date.toISOString()`.
- **Local Storage / State:** Component state only in `app/reminders/create.tsx`; no new `utils/storage.ts` keys.

---

## UI, Platform (Web vs Android) & i18n Impact

- **UI / Styling (`STYLE-RULES.md`):**
  - Preserves `#1E6DAC` brand cobalt accent (`colors.accentSolid`) for active chips / relative offset pill / icon accents.
  - Supports both Light and Dark themes and both `sana` and `sofi` styles via `useAppTheme()`.
  - Uses existing `IconSymbol` (`components/ui/icon-symbol.tsx`) — adding `'calendar': 'calendar-today'` (or `'event'`) to `MAPPING` if not already present, alongside existing `'clock': 'schedule'`.
- **Web vs Android:**
  - **Android:** Decoupled `@react-native-community/datetimepicker` (`mode="date"` and `mode="time"`, `is24Hour={true}`, `minimumDate={new Date()}`) + connected `-1h` / `+1h` controls.
  - **Web:** Connected `-1h` / `+1h` controls + `<input type="datetime-local">` synced via `toLocalISOString(date)` + relative hint.
- **Localization (`i18n/en.json` & `i18n/pl.json`):**
  - Option 4 keys under `createReminder`: `presetMinus1h`, `presetIn1h`, `changeDateA11y`, `changeTimeA11y`, `relativeInMinutes`, `relativeInHours`, `relativeInDays`, `todayLabel`, and `tomorrowLabel`.
- **Privacy / GDPR:**
  - Confirmed: No device contacts permission (`READ_CONTACTS` / `expo-contacts`) or new sensitive permissions are added.
  - No impact on `public/privacy/` or `public/delete-account/`.

---

## Testing Strategy

### Unit Tests (`utils/__tests__/dueDatePresets.test.ts`)
- Verify `computeDefaultDueDate(now)` across boundary timestamps:
  - `18:29:37.123` → `19:30:00.000`
  - `18:30:00.000` → `19:30:00.000`
  - `18:30:00.001` → `19:35:00.000`
  - `23:40:10.000` → next calendar day `00:45:00.000`
  - Always `seconds === 0`, `milliseconds === 0`, `minutes % 5 === 0`, and `result.getTime() > now.getTime()`.
- Verify `mergeDatePreservingTime(currentDate, pickedDate)` keeps `HH:mm` and sets `seconds = 0, ms = 0`.
- Verify `mergeTimePreservingDate(currentDate, pickedTime)` keeps `YYYY-MM-DD` and sets `seconds = 0, ms = 0`.
- Verify `applyOffsetMinutes` uses `now` for a positive offset from a past selection, rejects decrements that are not strictly future, and clears seconds/milliseconds.
- Verify `formatDueDateDisplay` for Today, Tomorrow, localized month/day, relative units, and 24-hour time.
- Verify `i18n/en.json` and `i18n/pl.json` key parity for all new `createReminder.*` keys.

### E2E Test Plan (`e2e/tests/027-datetime-picker.e2e.ts`)
- Log in and navigate to **New Reminder**.
- Assert `REQ-027-01`: initial displayed due time is rounded to a 5-minute mark (~1h from device clock) and **not** +24h.
- Tap `+1h` and `-1h` and assert the picker remains open-free while displayed time and relative indicator stay visible.
- Tap decoupled Date button (`testID="create-reminder-date-btn"`), pick a date and confirm → assert Time modal does **not** automatically open afterward.
- Tap decoupled Time button (`testID="create-reminder-time-btn"`), adjust time and confirm → assert updated `HH:mm` renders cleanly with no seconds.
- Fill title, select friend, submit, and verify via backend API (`GET /reminders/`) that the created reminder's `due_date` matches the expected rounded timestamp (`seconds === 0`).

---

## Verification Checklist

- [x] User selected Option 4; spec/plan status is `Approved`.
- [ ] `computeDefaultDueDate(now)` satisfies `REQ-027-01` and all unit tests pass (`npm test` / `node --test`).
- [ ] `i18n/en.json` and `i18n/pl.json` have matching keys for all new/changed copy.
- [ ] Light and dark themes verified on Web and Android (and both `sana` / `sofi` styles).
- [ ] `npx tsc --noEmit` passes with zero errors.
- [ ] E2E suite (`e2e/tests/027-datetime-picker.e2e.ts`) passes on Android emulator.
- [ ] No secrets or prohibited permissions introduced.
