# Feature Spec: Reminder Card UX Redesign & Collapsible Done Accordion (Option A)

## Metadata

- **Feature ID:** `FEAT-016`
- **Status:** `Implemented`
- **Owner:** `remind-anyone-fe`
- **Last Updated:** `2026-12-25`

---

## Goal & Non-Goals

### Goal
Redesign the reminder card and list layout in `app/(tabs)/index.tsx` (following **Option A — Action Pills & Collapsible Done Accordion**) to eliminate confusing duplicate checkmarks, remove the non-interactive decorative bell icon, make due dates human-readable, and cleanly separate active (`To-Do`) reminders from completed (`Done`) reminders on both Incoming and Outgoing tabs.

### Non-Goals
- Implementing the Outgoing "Remind again" backend call and button action (covered independently in `FEAT-017`, though the card footer layout reserves the left action slot cleanly for it).
- Implementing alternative card layout presets (Options B & C are saved in `ai-sessions-important-notes/2026-12-25-reminder-card-ux-alternatives.md` for future consideration).
- Changing backend API endpoints or reminder data models.

---

## User Flows

1. **Viewing active reminders (Incoming or Outgoing):**
   - User opens the Reminders tab and sees a full-width segmented swipe toggle (`Incoming` | `Outgoing`) inside a single pill track with a sliding active thumb (supporting both tap and horizontal swipe/drag gestures).
   - Active reminders (`status !== 'Completed'`) appear at the top under a `TO-DO (n)` section header.
   - Each card displays:
     - **Priority indicator (active cards only):** A `5px`-wide vertical frame bar flush along the rounded left edge (`testID="reminder-priority-bar-${id}"`, `accessibilityLabel` set to the localized severity label): green (`colors.success`) for `Low`, yellow/amber (`colors.warning`) for `Medium`, and red (`colors.danger`) for `High`. Completed cards omit this bright left bar.
     - **Top row:** User avatar + `"From: Name"` (Incoming) or `"To: Name"` (Outgoing) on the left; on the right (`cardHeaderRight`), completed cards show the muted `Done` pill next to the card collapse/expand chevron (`chevron.up` when expanded, `chevron.down` when collapsed) — active cards show the chevron alone (no top-right severity text pill badge).
     - **Body & Collapsing:** Cards default to expanded so actions remain immediately accessible. Tapping the counterparty header row, top-right chevron (`testID="reminder-collapse-toggle-${id}"`, `accessibilityRole="button"`, `accessibilityState={{ expanded }}`), or title toggles the card between expanded and collapsed states.
       - When **expanded**, the card shows the full title, optional description (long descriptions—exceeding 85 characters, containing more than 2 lines via line breaks, or wrapping past 2 lines via `onTextLayout`—are collapsed by default to 2 lines with `numberOfLines={2}` and `ellipsizeMode="tail"`, with a compact `"Show more"` / `"Show less"` toggle rendered below in `colors.accent`; tapping either the toggle or the description text toggles between collapsed and expanded), photo thumbnails, a clock icon + human-readable due date (e.g., `Today, 18:00`, `Tomorrow, 09:00`, or red `Overdue • 2h ago` when past due), and the footer action row.
       - When **collapsed**, the card stays compact: keeping the priority bar (active cards), counterparty header row (avatar + From/To + `Done` pill if completed + `chevron.down`), 1-line clamped title (`numberOfLines={1}`, `ellipsizeMode="tail"`), and due-date row (active cards), while hiding the description, photo thumbnails, and footer action row.
     - **Footer action row (no decorative bell icon, visible when expanded):**
       - On **Incoming (active):** Soft-green outlined pill button `[✓ Mark as done]` on the left.
       - On **Outgoing (active):** Subtle muted trash icon button on the right (left slot reserved for `FEAT-017` "Remind again" pill).
2. **Completing an incoming reminder:**
   - User taps `[✓ Mark as done]` on an active Incoming reminder.
   - `PUT /reminders/:id` (`{ status: 'Completed' }`) runs, local notifications are cancelled, and the reminder moves out of `TO-DO` into the `Done (n)` collapsible accordion at the bottom.
3. **Inspecting or archiving/deleting Done reminders:**
   - Completed reminders (`status === 'Completed'`) are grouped under a collapsible **`Done (n)`** accordion header with a chevron toggle.
   - When expanded, Done cards appear visually muted (`surface` background, subtle strikethrough on title, reduced emphasis) without a bright left priority bar, with a small green `Done` status pill in the top-right (distinct from the `Mark as done` action button) and an `Archive` pill (Incoming) or muted trash icon (Outgoing).
   - If there are 0 completed reminders on the active tab, the `Done` accordion header is hidden.
   - If there are 0 active reminders AND 0 completed reminders, the empty-state card (`reminders.empty`) is displayed. If there are 0 active reminders but >=1 completed reminders, show a compact "All caught up!" / empty active hint above the `Done (n)` accordion.

---

## Acceptance Criteria

- **Given** the user is on the Reminders screen
  **When** viewing the `Incoming` / `Outgoing` selector
  **Then** it renders as a full-width segmented pill track with a sliding active thumb that switches tabs on tap or horizontal swipe while preserving `reminders-tab-incoming` and `reminders-tab-outgoing` `testID`s.

- **Given** an active (To-Do) reminder (`status !== 'Completed'`)
  **When** rendered in the list
  **Then** it displays priority as a `5px`-wide colored left-side vertical frame bar flush along the card's rounded left edge (`testID="reminder-priority-bar-${id}"`: green for `Low`, yellow/amber for `Medium`, red for `High`) instead of a top-right severity text pill badge.

- **Given** an active Incoming reminder (`status === 'Created'`)
  **When** rendered on Android, iOS, or Web
  **Then** it shows an outlined `[✓ Mark as done]` action pill (not a bare filled green circle), and does NOT render the old non-interactive bell circle (`statusCircle`).

- **Given** a completed reminder (`status === 'Completed'`) on either Incoming or Outgoing
  **When** rendered in the list
  **Then** it is placed inside the collapsible `Done (n)` section below active reminders, styled with muted emphasis, strikethrough title, no bright left priority bar, and a small green `Done` pill badge in the top-right that is visually distinct from the `Mark as done` button.

- **Given** the `Done (n)` accordion header is tapped
  **When** toggled
  **Then** completed reminders collapse or expand smoothly, updating the chevron direction and accessible state (`accessibilityState={{ expanded }}`).

- **Given** an active reminder whose `due_date` is in the past
  **When** rendered
  **Then** the due-date row displays an overdue indicator (e.g., `Overdue • 2h ago` / `Zaległe • 2 godz. temu`) styled in `colors.danger`.

- **Given** an active reminder whose `due_date` is today, tomorrow, or a future date
  **When** rendered
  **Then** it displays a concise human-friendly timestamp without seconds (e.g., `Today, 18:00`, `Tomorrow, 09:00`, or localized short date + `HH:mm`).

- **Given** a reminder has a long description (exceeding 85 characters, containing more than 2 lines via line breaks, or wrapping past 2 lines via `onTextLayout`)
  **When** rendered in the list
  **Then** the description is collapsed by default to 2 lines (`numberOfLines={2}`, `ellipsizeMode="tail"`), a compact `"Show more"` / `"Show less"` toggle (`testID="reminder-desc-toggle-${id}"`, `accessibilityRole="button"`, `accessibilityState={{ expanded }}`) is rendered below it in `colors.accent`, and tapping the toggle or the description text itself toggles smoothly between collapsed (2 lines) and expanded (full text).

- **Given** the user taps `[✓ Mark as done]` on Incoming, `Archive` on a completed Incoming reminder, or Trash on an Outgoing reminder
  **When** the API call succeeds
  **Then** existing `testID` contracts (`reminder-card-${id}`, `reminder-priority-bar-${id}` on active cards, `reminder-complete-${id}`, `reminder-archive-btn-${id}`, `reminder-delete-${id}`) continue to work and the list refreshes accurately.

- **Given** a reminder card is rendered (defaulting to expanded so actions remain immediately accessible)
  **When** the user taps the card's counterparty header row, top-right chevron (`testID="reminder-collapse-toggle-${id}"`, `accessibilityRole="button"`, `accessibilityState={{ expanded }}`), or title
  **Then** the card collapses to a compact view keeping the priority bar (active cards), counterparty header row (avatar + From/To + `Done` pill if completed + `chevron.down`), 1-line clamped title, and due-date row (active cards), while hiding the description, photo thumbnails, and footer action row; tapping again expands the card back to its full view.

---

## API & Data Contract

- **Endpoints:** Unchanged (`GET /reminders/`, `PUT /reminders/:id`, `DELETE /reminders/:id`).
- **Local State:** Component state for `doneExpanded` (boolean, default `false` or collapsed when active items exist, or `true` when only done items exist).

---

## UI, Platform (Web vs Android) & i18n Impact

- **UI / Styling:**
  - Complies with `STYLE-RULES.md`: preserves `#1E6DAC` cobalt accent, works in both `light` and `dark` themes and both `Cinema` (`sana`) and `Frontier` (`sofi`) styles.
  - Ensure bottom list padding (`paddingBottom: 108`) prevents the floating `+` FAB from overlapping the last Done card's delete/archive button.
  - Add clean icon mappings in `components/ui/icon-symbol.tsx`: `clock` (`schedule`), `chevron.down` (`expand-more`), `chevron.up` (`expand-less`), and distinguish outlined vs filled check icons (`checkmark.circle` -> `check-circle-outline`, `checkmark.circle.fill` -> `check-circle`).
- **Web vs Android:** Uses standard React Native `SectionList` or `FlatList` + footer/section layout compatible with both static Web export and Android.
- **Localization (`i18n`):** Add matching keys in both `i18n/en.json` and `i18n/pl.json`:
  - `reminders.todoSection` (`"To-Do"` / `"Do zrobienia"`)
  - `reminders.doneSection` (`"Done"` / `"Zrobione"`)
  - `reminders.markAsDone` (`"Mark as done"` / `"Oznacz jako zrobione"`)
  - `reminders.doneBadge` (`"Done"` / `"Zrobione"`)
  - `reminders.allCaughtUp` (`"All caught up!"` / `"Wszystko zrobione!"`)
  - `reminders.today` (`"Today"` / `"Dzisiaj"`)
  - `reminders.tomorrow` (`"Tomorrow"` / `"Jutro"`)
  - `reminders.overdue` (`"Overdue"` / `"Zaległe"`)
  - `reminders.agoMinutes` / `reminders.agoHours` / `reminders.agoDays` (concise relative overdue units)
  - `reminders.showMore` (`"Show more"` / `"Pokaż więcej"`)
  - `reminders.showLess` (`"Show less"` / `"Pokaż mniej"`)
- **Privacy / GDPR:** No new permissions or data collection.

---

## Verification Checklist

- [ ] Feature behavior satisfies all `Given / When / Then` acceptance criteria.
- [ ] Unit tests cover relative due-date / overdue formatting helper in `utils/__tests__/`.
- [ ] `i18n/en.json` and `i18n/pl.json` have matching keys for all new/changed copy.
- [ ] Light and dark themes (and Cinema/Frontier styles) verified on Web and Android.
- [ ] Existing E2E / `testID` selectors preserved.
- [ ] `npx tsc --noEmit` passes with zero errors.
- [ ] No secrets or untracked credentials introduced.
