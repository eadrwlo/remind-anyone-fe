# Feature Spec: Active Reminder Limit (100), Profile Account Limits & Reminders List Virtualization

## Metadata

- **Feature ID:** `FEAT-022`
- **Status:** `Draft` (replaces initial invitation-limit implementation of `FEAT-022`)
- **Owner:** `remind-anyone-fe` (+ `remind-anyone-be-fastapi`)
- **Last Updated:** `2026-12-26`

---

## Goal & Non-Goals

### Goal
1. **Replace the earlier friend invitation limit with an Active Sent Reminders limit of `100` per user** (`creator_id == current_user.id AND status == 'Created'`), using a centralized backend `QuotaService` designed as the foundation for future Ads and Paid tiers.
2. **Remove the friend invitation limit completely for now** (no `429` cap on `POST /friends/invitations`, no `Pending invitations` meter on Profile, keep the Friends `SectionList`/`FlatList` Android virtualization).
3. **Display active reminder quota usage** (`Active reminders: X / 100`) in the **Account Limits** card on the **Profile** tab (`app/(tabs)/profile.tsx`).
4. **Optimize the Reminders list (`app/(tabs)/index.tsx`) for 100+ items on Android** (memoized cards, virtualized expanded Done section, tuned `windowSize`/`removeClippedSubviews`, and composite Postgres indexes).

### Non-Goals
- Billing, subscriptions, or rewarded-ad SDK integrations (deferred to future monetization milestone; Step 1 prepares the structured API contract with `tier: "free"` and `upgrade_available: false`).
- Capping friend invitations, accepted friends, or incoming reminders sent *to* the user.
- Capping completed (`status == 'Completed'`) reminders in Step 1.

---

## EARS Requirements

1. **Remove Friend Invitation Limit:**
   - **WHEN** a user calls `POST /friends/invitations` or `POST /friends/`, the backend SHALL NOT enforce a pending outgoing invitation cap (`FREE_MAX_PENDING_OUTGOING_INVITATIONS` check removed).
   - `GET /friends/invitations` SHALL return `{ incoming, outgoing }` without invitation quota enforcement, and `GET /friends/limits` SHALL be replaced by `GET /reminders/limits` (or `/me/limits`).

2. **Active Sent Reminders Limit (`100` per user):**
   - **WHEN** a user calls `POST /reminders/`, **IF** the user already has `>= FREE_MAX_ACTIVE_REMINDERS` (`100`, configurable in `app/core/config.py`) rows in `Reminder` where `creator_id == current_user.id AND status == 'Created'`, the backend SHALL reject the request with HTTP `429 Too Many Requests` and structured detail:
     ```json
     {
       "message": "You have reached the limit of 100 active reminders.",
       "code": "ACTIVE_REMINDER_LIMIT_REACHED",
       "resource": "active_reminders",
       "used": 100,
       "limit": 100,
       "upgrade_available": false
     }
     ```
   - **WHEN** an active reminder created by the user is marked `Completed` (by recipient) or deleted (by creator/recipient), `active_reminders_used` SHALL decrement immediately, freeing a slot.
   - **WHEN** a friend sends a reminder *to* the user, the recipient's own `active_reminders_used` count SHALL NOT block the sender.

3. **Quota Visibility API & Profile Account Limits Card:**
   - **WHEN** the client calls `GET /reminders/limits`, the backend SHALL return `ReminderLimitsRead`:
     ```json
     {
       "tier": "free",
       "active_reminders_used": 12,
       "active_reminders_limit": 100,
       "total_reminders_created": 28,
       "upgrade_available": false
     }
     ```
   - **WHILE** on the Profile tab (`app/(tabs)/profile.tsx`), the app SHALL fetch `GET /reminders/limits` on mount and screen focus (`useFocusEffect`) and render the **Account Limits** card (`testID="profile-account-limits-card"`) displaying:
     - Title (`Account Limits` / `Limity konta`) and plan pill (`Free plan` / `Plan darmowy`, `testID="profile-limits-plan-badge"`).
     - Row label (`Active reminders` / `Aktywne przypomnienia`) and live ratio (`{used} / {limit}`, `testID="profile-limits-reminders-count"`).
     - Horizontal progress bar (`testID="profile-limits-reminders-bar"`) using cobalt `#1E6DAC` (`< 80%`), amber warning (`80–99%`), and red danger (`100%`).
     - Helper caption explaining that completing or deleting an active reminder frees up a slot.
   - **WHEN** `POST /reminders/` returns HTTP `429` with `code === "ACTIVE_REMINDER_LIMIT_REACHED"`, `app/reminders/create.tsx` SHALL display a localized EN/PL alert explaining the `100` active reminder limit and how to free a slot.

4. **Android Reminders List Performance & Database Indexing:**
   - **WHILE** rendering `app/(tabs)/index.tsx`, active (`To-Do`) and expanded completed (`Done`) reminders SHALL be rendered through a virtualized list (`SectionList` or flat unified `FlatList` data array with section headers) rather than eager `.map()` inside `ListFooterComponent`.
   - Reminder card rows SHALL be wrapped in `React.memo` with stable `useCallback` handlers and tuned Android virtualization props (`windowSize={5}`, `initialNumToRender={10}`, `maxToRenderPerBatch={8}`, `updateCellsBatchingPeriod={50}`, `removeClippedSubviews={Platform.OS === 'android'}`).
   - Backend `init_db()` SHALL create idempotent composite indexes on `reminder`:
     - `ix_reminder_creator_status_due ON reminder (creator_id, status, due_date)`
     - `ix_reminder_recipient_status_due ON reminder (recipient_id, status, due_date)`

### Permission & Edge-Case Truth Table

| Scenario | Expected Result |
| :--- | :--- |
| `active_reminders_used < 100` | `POST /reminders/` succeeds (`200 OK`) |
| `active_reminders_used == 100` | `POST /reminders/` returns `429` (`ACTIVE_REMINDER_LIMIT_REACHED`) + localized alert in `create.tsx` |
| Recipient marks 1 reminder `Completed` | Creator's `active_reminders_used` drops to `99`; creator can send a new reminder |
| Creator deletes 1 active reminder | Creator's `active_reminders_used` drops to `99`; creator can send a new reminder |
| User has `100` active reminders, friend sends them a new reminder | Succeeds (`200 OK`); limit applies only to reminders *created by* the sender |
| User sends friend invitation (`POST /friends/invitations`) | Succeeds with no invitation count limit |

---

## UI, Platform (Web vs Android), i18n & Privacy Impact

- **UI / Styling:** Follows `STYLE-RULES.md` (`#1E6DAC` cobalt accent, Light & Dark modes, Cinema & Frontier styles).
- **Web vs Android:** `removeClippedSubviews` enabled only on Android (`Platform.OS === 'android'`); alert handling works on both Web (`window.alert` / inline) and Android (`Alert.alert`).
- **Localization (`i18n/en.json` & `i18n/pl.json`):** Full EN/PL parity for `profile.accountLimits.*` (updated from pending invitations to active reminders) and `createReminder.limitReachedTitle` / `createReminder.limitReachedBody`.
- **Privacy / GDPR:** Uses only aggregate SQL `COUNT(*)`; zero PII or device contacts access.
