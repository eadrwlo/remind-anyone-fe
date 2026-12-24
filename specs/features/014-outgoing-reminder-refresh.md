# Feature Spec: Outgoing Reminder Auto-Refresh on Return

## Metadata

- **Feature ID:** `FEAT-014`
- **Status:** `Implemented`
- **Owner:** `Coordinator`
- **Last Updated:** `2026-12-24`
- **Related Spec:** [`002-reminders-and-notifications.md`](./002-reminders-and-notifications.md)

---

## Goal & Non-Goals

### Goal
Ensure that when a user creates and sends a reminder from `/reminders/create` and returns to the Reminders tab (`app/(tabs)/index.tsx`), the Reminders list automatically refreshes with a single `GET /reminders/` API call so the newly sent reminder appears immediately in the **Outgoing** (`'sent'`) tab without requiring a manual pull-to-refresh.

### Non-Goals
- Optimistic client-side insertion of reminders into local state prior to server confirmation.
- Changing backend `POST /reminders/` or `GET /reminders/` payloads.
- Polling or WebSocket real-time push updates while the Reminders screen stays continuously focused.
- Adding new user-facing copy or changing visual styling.

---

## EARS Requirements

- **REQ-014-01 (Focus refresh on initial mount):**
  WHEN the Reminders screen (`app/(tabs)/index.tsx`) mounts and gains focus, the system SHALL execute one `GET /reminders/` request and update the rendered list.
- **REQ-014-02 (Focus refresh after creating a reminder):**
  WHILE the Reminders screen remains mounted behind the `/reminders/create` modal, WHEN `/reminders/create` completes `POST /reminders/` and navigates back via `router.back()`, the Reminders screen SHALL regain focus and execute `GET /reminders/` so the newly created reminder is immediately present in the `Outgoing` (`'sent'`) tab without manual pull-to-refresh.
- **REQ-014-03 (Focus refresh when returning from other tabs):**
  WHEN the user switches from another tab (`Friends` or `Profile`) back to the Reminders tab, the system SHALL execute `GET /reminders/` and sync local reminder notifications for the authenticated user.
- **REQ-014-04 (No redundant refetch on unrelated user state updates):**
  WHILE the Reminders screen stays focused, IF non-ID user fields change (such as profile picture updates in `AuthContext`), the system SHALL NOT trigger an unnecessary `GET /reminders/` refetch (callback dependency keyed on `user?.id`).
- **REQ-014-05 (Pull-to-refresh preserved):**
  WHEN the user pulls down on the Reminders list (`RefreshControl`), the system SHALL execute `GET /reminders/` and update the list.

### Truth Table — When `GET /reminders/` Fires

| Screen State (`WHILE`) | Trigger (`WHEN`) | `GET /reminders/` Called? | Expected Result (`SHALL`) |
| :--- | :--- | :---: | :--- |
| Unmounted | Initial mount & focus | Yes (1x) | Loads reminders & syncs notifications |
| Mounted behind `/reminders/create` | `router.back()` after `POST /reminders/` | Yes (1x) | Newly sent reminder visible in Outgoing tab |
| Blurred (on Friends / Profile tab) | User taps Reminders tab | Yes (1x) | Reminders list refreshes |
| Focused on Reminders tab | User pulls to refresh | Yes (1x) | Reminders list refreshes |
| Focused on Reminders tab | `user.picture` updated (`user.id` unchanged) | No | No redundant API call |

---

## User Flows

1. **Send reminder & verify Outgoing list (Happy Path):**
   - User opens the Reminders tab, taps `+` FAB (`reminders-fab-create`) to open `/reminders/create`.
   - User fills in title, selects a friend, and taps Send.
   - `POST /reminders/` succeeds and `router.back()` dismisses the modal.
   - Reminders screen regains focus, automatically runs `GET /reminders/`, and switching to (or already viewing) the `Outgoing` tab immediately displays the newly sent reminder without pulling to refresh.
2. **Pull-to-refresh & tab switch (Secondary):**
   - Pulling down on the list or switching back from another tab continues to refresh reminders cleanly.

---

## API & Data Contract

- **Endpoints:**
  - `GET /reminders/` — unchanged response `Reminder[]`
  - `POST /reminders/` — unchanged request `{ title, description, due_date, severity, recipient_id }`
- **Local Storage / State:**
  - No new keys in `utils/storage.ts`.
  - Uses `useAuth().user?.id` as the memoization dependency for `fetchReminders`.

---

## UI, Platform (Web vs Android) & i18n Impact

- **UI / Styling:** No visual changes; fully aligned with `STYLE-RULES.md` (light/dark theme toggles, `#1E6DAC` cobalt accent, layout unchanged).
- **Web vs Android:** `useFocusEffect` from `expo-router` works identically on Android native stack modals and Expo Web static routes.
- **Localization (`i18n`):** No new user-facing strings; EN (`i18n/en.json`) and PL (`i18n/pl.json`) parity remains intact.
- **Privacy / GDPR & No-Contacts Check:** No new permissions, no device contacts access (`READ_CONTACTS` / `expo-contacts` remain unused), and no additional PII collected or logged.

---

## Verification Checklist

- [x] `app/(tabs)/index.tsx` uses `useFocusEffect` + `useCallback` keyed on `user?.id` (no duplicate mount fetch).
- [x] `specs/features/002-reminders-and-notifications.md` stays in sync with focus-refresh behavior.
- [x] `npx tsc --noEmit`, `npm run lint`, `node --test utils/__tests__/*.test.ts`, and `npx expo export -c --platform web` all exit 0.
- [x] Android E2E test (`e2e/tests/014-outgoing-reminder-refresh.e2e.ts`) verifies creating a reminder in UI and seeing it immediately in Outgoing without manual pull-to-refresh.
- [x] Dual-emulator QA (`pixel_34` and `galaxy_s25_34`) passes with zero fatal/JS errors and verified screenshots.
