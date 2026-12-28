# Feature Spec: Free Plan Limits (10 Active Reminders, 100 Reminder Quota, 10 Friends), Profile Account Limits & Reminders List Virtualization

## Metadata

- **Feature ID:** `FEAT-022`
- **Status:** `In Progress` (updated with 10 active reminders, 100 reminder quota, and 10 friends limits)
- **Owner:** `remind-anyone-fe` (+ `remind-anyone-be-fastapi`)
- **Last Updated:** `2026-12-26`

---

## Goal & Non-Goals

### Goal
1. **Enforce free-plan limits through a centralized backend `QuotaService`** designed as the foundation for future Ads and Paid tiers:
   - `FREE_MAX_ACTIVE_REMINDERS = 10` (`creator_id == current_user.id AND status == 'Created'`).
   - `FREE_MAX_REMINDERS_QUOTA = 100` (per-user `reminders_quota` defaulting to `100` for new users on the free plan; `reminders_used` tracks total reminders created and does not decrement on deletion).
   - `FREE_MAX_FRIENDS = 10` (accepted friends count per user; enforced when sending invitations at cap and when accepting/auto-accepting invitations).
2. **Display all three quota meters** (`Active reminders: X / 10`, `Reminder quota: Y / 100`, `Friends: Z / 10`) in the **Account Limits** card on the **Profile** tab (`app/(tabs)/profile.tsx`).
3. **Optimize the Reminders list (`app/(tabs)/index.tsx`) for large lists on Android** (memoized cards, virtualized expanded Done section, tuned `windowSize`/`removeClippedSubviews`, and composite Postgres indexes).

### Non-Goals
- Billing, subscriptions, or rewarded-ad SDK integrations (deferred to future monetization milestone; Step 1 prepares the structured API contract with `tier: "free"` and `upgrade_available: false`).
- Capping pending outgoing friend invitations when the user is still below the accepted friends limit.
- Capping incoming reminders sent *to* the user based on the recipient's own limits.

---

## EARS Requirements

1. **Free-Plan Config Defaults (`app/core/config.py`):**
   - `FREE_MAX_ACTIVE_REMINDERS: int = 10`
   - `FREE_MAX_REMINDERS_QUOTA: int = 100`
   - `FREE_MAX_FRIENDS: int = 10`

2. **Per-User Reminder Quota (`100` for new users on free plan):**
   - `User` model SHALL include `reminders_quota: int` (defaulting to `settings.FREE_MAX_REMINDERS_QUOTA` = `100`) and `reminders_used: int` (defaulting to `0`).
   - Backend `init_db()` SHALL add both columns idempotently on PostgreSQL (`ALTER TABLE "user" ADD COLUMN IF NOT EXISTS reminders_quota INTEGER NOT NULL DEFAULT 100`, `ALTER TABLE "user" ADD COLUMN IF NOT EXISTS reminders_used INTEGER NOT NULL DEFAULT 0`).
   - **WHEN** a user calls `POST /reminders/`, **IF** `reminder_quota_used >= reminder_quota_limit` (`max(user.reminders_used, total_reminders_created) >= user.reminders_quota`), the backend SHALL reject with HTTP `429 Too Many Requests`:
     ```json
     {
       "message": "You have reached your quota of 100 reminders.",
       "code": "REMINDER_QUOTA_REACHED",
       "resource": "reminder_quota",
       "used": 100,
       "limit": 100,
       "upgrade_available": false
     }
     ```
   - On successful reminder creation, `current_user.reminders_used` SHALL be incremented to `quota_used + 1`. Deleting a reminder SHALL free an *active* slot but SHALL NOT decrement `reminders_used`.

3. **Active Sent Reminders Limit (`10` per user):**
   - **WHEN** a user calls `POST /reminders/`, **IF** the user already has `>= FREE_MAX_ACTIVE_REMINDERS` (`10`) rows in `Reminder` where `creator_id == current_user.id AND status == 'Created'`, the backend SHALL reject the request with HTTP `429 Too Many Requests` and structured detail:
     ```json
     {
       "message": "You have reached the limit of 10 active reminders.",
       "code": "ACTIVE_REMINDER_LIMIT_REACHED",
       "resource": "active_reminders",
       "used": 10,
       "limit": 10,
       "upgrade_available": false
     }
     ```
   - **WHEN** an active reminder created by the user is marked `Completed` (by recipient) or deleted (by creator/recipient), `active_reminders_used` SHALL decrement immediately, freeing an active slot.
   - **WHEN** a friend sends a reminder *to* the user, the recipient's own limits SHALL NOT block the sender.

4. **Friends Limit (`10` on free plan):**
   - **WHEN** a user calls `POST /friends/invitations`, `POST /friends/`, or `POST /friends/invitations/{sender_id}/accept`, **IF** either user who would gain an accepted friendship already has `>= FREE_MAX_FRIENDS` (`10`) accepted friends (deduplicated across legacy two-row friendships), the backend SHALL reject with HTTP `429 Too Many Requests`:
     ```json
     {
       "message": "You have reached the limit of 10 friends.",
       "code": "FRIENDS_LIMIT_REACHED",
       "resource": "friends",
       "used": 10,
       "limit": 10,
       "upgrade_available": false
     }
     ```
   - Sending invitations while below `10` accepted friends SHALL continue to have no separate pending-invitation cap.

5. **Quota Visibility API & Profile Account Limits Card:**
   - **WHEN** the client calls `GET /reminders/limits`, the backend SHALL return `ReminderLimitsRead`:
     ```json
     {
       "tier": "free",
       "active_reminders_used": 4,
       "active_reminders_limit": 10,
       "total_reminders_created": 28,
       "reminder_quota_used": 30,
       "reminder_quota_limit": 100,
       "friends_used": 3,
       "friends_limit": 10,
       "upgrade_available": false
     }
     ```
   - **WHILE** on the Profile tab (`app/(tabs)/profile.tsx`), the app SHALL fetch `GET /reminders/limits` on mount and screen focus (`useFocusEffect`) and render the **Account Limits** card (`testID="profile-account-limits-card"`) displaying:
     - Title (`Account Limits` / `Limity konta`) and plan pill (`Free plan` / `Plan darmowy`, `testID="profile-limits-plan-badge"`).
     - **Active reminders** (`{used} / {limit}`, `testID="profile-limits-reminders-count"`, bar `testID="profile-limits-reminders-bar"`).
     - **Reminder quota** (`{used} / {limit}`, `testID="profile-limits-quota-count"`, bar `testID="profile-limits-quota-bar"`).
     - **Friends** (`{used} / {limit}`, `testID="profile-limits-friends-count"`, bar `testID="profile-limits-friends-bar"`).
     - Horizontal progress bars using cobalt `#1E6DAC` (`< 80%`), amber warning (`80–99%`), and red danger (`100%`).
     - Helper caption explaining that completing or deleting an active reminder frees an active slot.
   - **WHEN** `POST /reminders/` returns HTTP `429` with `ACTIVE_REMINDER_LIMIT_REACHED` or `REMINDER_QUOTA_REACHED`, `app/reminders/create.tsx` SHALL display the corresponding localized EN/PL alert.
   - **WHEN** friend invite or accept returns HTTP `429` with `FRIENDS_LIMIT_REACHED`, `app/(tabs)/friends.tsx` SHALL display the localized EN/PL alert.

6. **Android Reminders List Performance & Database Indexing:**
   - **WHILE** rendering `app/(tabs)/index.tsx`, active (`To-Do`) and expanded completed (`Done`) reminders SHALL be rendered through a virtualized list (`SectionList` or flat unified `FlatList` data array with section headers) rather than eager `.map()` inside `ListFooterComponent`.
   - Reminder card rows SHALL be wrapped in `React.memo` with stable `useCallback` handlers and tuned Android virtualization props (`windowSize={5}`, `initialNumToRender={10}`, `maxToRenderPerBatch={8}`, `updateCellsBatchingPeriod={50}`, `removeClippedSubviews={Platform.OS === 'android'}`).
   - Backend `init_db()` SHALL create idempotent composite indexes on `reminder`:
     - `ix_reminder_creator_status_due ON reminder (creator_id, status, due_date)`
     - `ix_reminder_recipient_status_due ON reminder (recipient_id, status, due_date)`

### Permission & Edge-Case Truth Table

| Scenario | Expected Result |
| :--- | :--- |
| `active_reminders_used < 10` and `reminder_quota_used < 100` | `POST /reminders/` succeeds (`200 OK`), `reminders_used` increments by 1 |
| `active_reminders_used == 10` and `reminder_quota_used < 100` | `POST /reminders/` returns `429` (`ACTIVE_REMINDER_LIMIT_REACHED`) + localized alert |
| `reminder_quota_used == 100` (even if `active_reminders_used < 10`) | `POST /reminders/` returns `429` (`REMINDER_QUOTA_REACHED`) + localized alert |
| Recipient marks 1 reminder `Completed` | Creator's `active_reminders_used` drops by 1; `reminder_quota_used` unchanged |
| Creator deletes 1 active reminder | Creator's `active_reminders_used` drops by 1; `reminder_quota_used` unchanged |
| User has `10` active reminders or `100` quota used, friend sends them a reminder | Succeeds (`200 OK`); limits apply only to the sender |
| User has `< 10` accepted friends and sends invitations | Succeeds with no pending-invitation count limit |
| User has `10` accepted friends and tries to invite or accept | Returns `429` (`FRIENDS_LIMIT_REACHED`) + localized alert |

---

## UI, Platform (Web vs Android), i18n & Privacy Impact

- **UI / Styling:** Follows `STYLE-RULES.md` (`#1E6DAC` cobalt accent, Light & Dark modes, Cinema & Frontier styles).
- **Web vs Android:** `removeClippedSubviews` enabled only on Android (`Platform.OS === 'android'`); alert handling works on both Web (`window.alert` / inline) and Android (`Alert.alert`).
- **Localization (`i18n/en.json` & `i18n/pl.json`):** Full EN/PL parity for `profile.accountLimits.*`, `createReminder.limitReached*`, `createReminder.quotaReached*`, and `friends.limitReached*`.
- **Privacy / GDPR:** Uses only aggregate SQL `COUNT(*)` and per-user numeric counters; zero PII or device contacts access.
