# Feature Spec: Priority Levels Guide on Profile Tab & Yellow Medium Badge

## Metadata

- **Feature ID:** `FEAT-021`
- **Status:** `Implemented`
- **Owner:** `remind-anyone-fe`
- **Last Updated:** `2026-12-25`

---

## Goal & Non-Goals

### Goal
1. Display a clean **"Priority levels"** guide card on the Profile tab (`app/(tabs)/profile.tsx`) explaining what **Low**, **Medium**, and **High** actually do — deriving the exact schedule chips directly from `utils/notificationSchedule.ts` so the guide stays truthful and ready for future configurability.
2. Update the `Medium` priority badge color (`colors.warning`) to crisp, accessible **yellow** across both Cinema (`sana`) and Frontier (`sofi`) design styles in Light and Dark modes.

### Non-Goals
- Making notification schedules user-editable yet (planned for a future feature; component structure is designed to accept editable rows later).
- Changing backend models or notification scheduling cadence.

---

## EARS Requirements

1. **Priority Guide Single Source of Truth (`utils/notificationSchedule.ts`):**
   - `utils/notificationSchedule.ts` SHALL export `getPriorityLevelGuides()` returning descriptors for `Low`, `Medium`, and `High` whose `slotKeys` are derived directly from `MEDIUM_REMINDER_SLOTS` and `HIGH_REMINDER_SLOTS` (and `Low`'s `['24h', '1h', '0m']` fallback cadence).
   - **High** priority copy SHALL truthfully describe real app behavior (`AndroidImportance.MAX` urgent heads-up + strong vibration + frequent alerts) and SHALL NOT claim an escalating custom alarm sound.

2. **Profile Priority Levels Card (`components/priority-levels-card.tsx` & `app/(tabs)/profile.tsx`):**
   - **WHILE** viewing the Profile tab, the user SHALL see the **"Priority levels"** card (`testID="profile-priority-levels-card"`) between the Style/Theme card and the Exact Reminder Timing card.
   - The card subtitle SHALL read `"How often each priority notifies you and your friends"` (EN) / `"Jak często dany priorytet powiadamia Ciebie i Twoich znajomych"` (PL).
   - Each of the three rows (`Low`, `Medium`, `High`) SHALL render:
     - Severity pill badge matching the exact theme colors (`colors.success`, `colors.warning`, `colors.danger`).
     - Concise label (`Gentle`, `Balanced`, `Urgent`) and truthful one-line description.
     - Compact wrapped schedule chips (`24h`, `6h`, `1h`, `15m`, `Due`, `+5m`, etc.).

3. **Yellow `Medium` Priority Color (`constants/theme.ts`):**
   - **WHEN** `colors.warning` is rendered in either Cinema (`sana`) or Frontier (`sofi`), it SHALL use high-contrast yellow (`#eab308` in Light mode, `#facc15` in Dark mode) with `#000000` (`colors.warningText`) text for crisp WCAG legibility.

---

## UI, Platform (Web vs Android), i18n & Privacy Impact

- **UI / Styling:** Follows `STYLE-RULES.md` and approved mockup (`feat_021_priority_levels_profile_mockup_1798236125494.jpg`).
- **Localization (`i18n/en.json` & `i18n/pl.json`):** Matching keys under `profile.priorityGuide*` and `profile.prioritySlot*`.
- **Privacy / GDPR:** Purely informational UI; zero new permissions or data collection.
