# Feature Spec: Move Dark/Light Switch to Profile

## Metadata

- **Feature ID:** `FEAT-023`
- **Status:** `Implemented`
- **Owner:** `remind-anyone-fe`
- **Last Updated:** `2026-12-26`

---

## Goal & Non-Goals

### Goal
Remove the Light/Dark `ThemeToggle` pill from the authenticated Reminders tab header (`app/(tabs)/index.tsx`) so all authenticated appearance controls (both Style and Light/Dark Theme) live together on the Profile screen (`app/(tabs)/profile.tsx` via `ThemeSegmentedControl`), keeping the Reminders header uncluttered and consistent with the Friends tab.

### Non-Goals
- Removing `ThemeToggle` from unauthenticated Welcome (`app/(auth)/welcome.tsx`, `app/(auth)/welcome.web.tsx`) or Login (`app/(auth)/login.tsx`, `app/(auth)/login.web.tsx`) screens, where users have no access to the Profile tab and `STYLE-RULES.md` requires light/dark switching.
- Changing theme persistence (`theme_preference` in `utils/storage.ts`) or adding a separate `"system"` segment.
- Adding new i18n keys (`theme.label`, `theme.light`, and `theme.dark` already exist in both `i18n/en.json` and `i18n/pl.json`).

---

## User Flows

1. **Authenticated Theme Switching (Primary Flow):**
   - User opens the app and lands on the Reminders tab (`app/(tabs)/index.tsx`), which displays the clean screen title and Incoming/Outgoing segmented toggle without a header `ThemeToggle` pill.
   - User navigates to the Profile tab (`app/(tabs)/profile.tsx`), locates the appearance card containing `StyleSegmentedControl` and `ThemeSegmentedControl`, and taps Light (`theme.light`) or Dark (`theme.dark`).
   - `ThemeContext` updates the active color scheme immediately across all tabs and persists `theme_preference` via `utils/storage.ts`.
2. **Unauthenticated Theme Switching (Welcome & Login):**
   - Unauthenticated users on `welcome` or `login` (native or web) retain `<ThemeToggle compact />` so they can toggle Light/Dark mode before signing in.

---

## Acceptance Criteria

- **Given** an authenticated user is on the Reminders tab (`app/(tabs)/index.tsx`)
  **When** the Reminders screen renders
  **Then** no `ThemeToggle` button is rendered in the Reminders header (`headerBlock` displays only `tabs.reminders` title and the `SegmentedSwipeToggle`).

- **Given** an authenticated user navigates to the Profile tab (`app/(tabs)/profile.tsx`)
  **When** the user taps Light (`theme-segmented-light`) or Dark (`theme-segmented-dark`) in `ThemeSegmentedControl`
  **Then** `setPreference('light' | 'dark')` updates the active color scheme across Cinema (`sana`) and Frontier (`sofi`) styles, sets `accessibilityState.selected`, and persists `theme_preference` via `utils/storage.ts`.

- **Given** an unauthenticated user is on Welcome (`app/(auth)/welcome.tsx` / `welcome.web.tsx`) or Login (`app/(auth)/login.tsx` / `login.web.tsx`)
  **When** the screen renders
  **Then** `<ThemeToggle compact />` remains available per `STYLE-RULES.md`.

---

## API & Data Contract

- **Endpoints:** None (client-only preference).
- **Local Storage / State:** Uses existing `theme_preference` key in `utils/storage.ts` via `ThemeContext` (`useThemePreference`).

---

## UI, Platform (Web vs Android) & i18n Impact

- **UI / Styling:** Aligned with `STYLE-RULES.md`; Reminders header matches Friends header (`screenTitle` + `SegmentedSwipeToggle`), and Profile retains the unified appearance card (`StyleSegmentedControl` + `ThemeSegmentedControl`) using `colors.panel`, `colors.border`, `colors.primaryBtnBg`, `colors.primaryBtnText`, and `#1E6DAC` brand cobalt accent.
- **Web vs Android:** Shared behavior across Web and Android in `app/(tabs)/index.tsx` and `app/(tabs)/profile.tsx`; unauthenticated `welcome(.web).tsx` and `login(.web).tsx` preserve `ThemeToggle`.
- **Localization (`i18n`):** Reuses existing `theme.label` (`Theme` / `Motyw`), `theme.light` (`Light` / `Jasny`), and `theme.dark` (`Dark` / `Ciemny`) keys in `i18n/en.json` and `i18n/pl.json`.
- **Privacy / GDPR:** No impact; no new permissions or data collection.

---

## Verification Checklist

- [x] Feature behavior satisfies all `Given / When / Then` acceptance criteria.
- [x] `i18n/en.json` and `i18n/pl.json` have matching keys for all copy.
- [x] Light/Dark and Cinema/Frontier token compatibility verified in `components/theme-toggle.tsx` and `constants/theme.ts`.
- [x] `npx tsc --noEmit` passes with zero errors.
- [x] No secrets or untracked credentials introduced.
