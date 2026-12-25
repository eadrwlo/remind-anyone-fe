# Reminder Card UX — Saved Design Alternatives (Options B & C)

- **Date:** 2026-12-25
- **Chosen for initial implementation:** **Option A** — Action Pills & Collapsible Done Accordion (see `specs/features/016-reminder-card-ux-and-done-accordion.md`)
- **Future idea:** Expose Reminder Card Layout as a user-selectable preference (similar to the existing `Cinema` / `Frontier` design style switcher in `ThemeContext` + `utils/storage.ts`).

---

## Option B — Compact Checklist Cards & To-Do / Done Sub-Filter

**Concept:** High-density layout inspired by Things 3 / Todoist for users who manage many reminders at once.

- **List structure:** Secondary segmented sub-filter chips (`To-Do (n)` | `Done (n)`) directly below `Incoming` | `Outgoing` tabs. Keeps active reminders 100% free of completed items.
- **Priority indicator:** 4px vertical colored stripe on the left edge of the card (`colors.danger`, `colors.warning`, `colors.success`) instead of a top badge.
- **Metadata density:** Avatar + `"To: Name"` / `"From: Name"` + relative due date combined on a single compact line.
- **Incoming Complete action:** Large hollow circular checkbox (`○`, ~24px) on the left edge of the card — universally recognized as "tap to complete" with zero confusion against a filled green status badge.
- **Outgoing Re-Remind & Delete:** Cobalt-outlined pill `[🔔)) Remind]` on the left; destructive Delete moved behind a subtle `⋯` overflow menu on the right to prevent accidental taps.

---

## Option C — Split Action Footer & Compact Completed Rows

**Concept:** Thumb-friendly split action footer with ultra-compact completed history rows.

- **List structure:** `ACTIVE (n)` cards on top; collapsible `COMPLETED (n) ⌄` panel below where completed reminders render as **single-line compact rows** (`✓ Title • Name • [Archive / Trash]`) inside one grouped panel instead of full-height cards.
- **Card header:** Priority pill (`HIGH` / `MEDIUM` / `LOW`) on the left paired with a due-date pill (`Overdue 2h` / `Today, 18:00`) on the right.
- **Outgoing Re-Remind:** Full-width soft cobalt-tinted footer button (`~80%` width) personalized with recipient's first name: `[🔔)) Nudge Alex]` (switching to `✓ Nudged 3m ago` during cooldown), paired with a compact trash button (`~20%` width) on the right.
- **Incoming Complete:** Full-width soft-green footer button `[✓ Mark Done]` separated by a subtle hairline divider.

---

## Ideas for Future Layout Switcher

If implemented later alongside `DesignStyleId`:
- Persist `reminderCardLayout: 'standard' | 'compact' | 'split'` via `utils/storage.ts`.
- Keep all business logic (filtering, sorting, completion, archiving, deletion, re-remind cooldown) shared in a hook/helper so layout variants only swap the presentation component.
