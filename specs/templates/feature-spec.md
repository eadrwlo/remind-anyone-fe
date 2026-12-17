# Feature Spec: <Feature Name>

## Metadata

- **Feature ID:** `FEAT-XXX`
- **Status:** `Draft` | `In Review` | `Approved` | `Implemented`
- **Owner:** `<name or role>`
- **Last Updated:** `YYYY-MM-DD`

---

## Goal & Non-Goals

### Goal
Describe the user problem being solved and the desired outcome in 1–3 sentences.

### Non-Goals
List what is explicitly out of scope for this change.

---

## User Flows

1. Step-by-step primary flow (happy path).
2. Relevant secondary or error/edge flows.

---

## Acceptance Criteria

- **Given** `<initial context or precondition>`
  **When** `<user action or system event>`
  **Then** `<observable outcome>`

- **Given** `<edge/error condition>`
  **When** `<user action or system event>`
  **Then** `<expected fallback or validation behavior>`

---

## API & Data Contract

- **Endpoints:** List backend endpoints called via `services/api.ts` (method, path, request payload, response shape, error codes).
- **Local Storage / State:** Note any keys in `utils/storage.ts`, `AuthContext`, or `ThemeContext`.

---

## UI, Platform (Web vs Android) & i18n Impact

- **UI / Styling:** Confirm alignment with `STYLE-RULES.md` (light/dark mode, `#1E6DAC` brand accent, component layout).
- **Web vs Android:** Document any platform-specific behavior (e.g., `.web.tsx` overrides, modals, safe-area insets, push notifications).
- **Localization (`i18n`):** List new or updated translation keys required in both `i18n/en.json` and `i18n/pl.json`.
- **Privacy / GDPR:** Confirm no prohibited permissions (e.g., device contacts) and note any impact on `public/privacy/` or `public/delete-account/`.

---

## Verification Checklist

- [ ] Feature behavior satisfies all `Given / When / Then` acceptance criteria.
- [ ] `i18n/en.json` and `i18n/pl.json` have matching keys for all new/changed copy.
- [ ] Light and dark themes verified on Web and Android.
- [ ] `npx tsc --noEmit` passes with zero errors.
- [ ] No secrets or untracked credentials introduced.
