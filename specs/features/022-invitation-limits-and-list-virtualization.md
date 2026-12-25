# Feature Spec: Invitation Limits (100), Profile Account Limits Card & Android List Virtualization

## Metadata

- **Feature ID:** `FEAT-022`
- **Status:** `Implemented`
- **Owner:** `remind-anyone-fe` (+ `remind-anyone-be-fastapi`)
- **Last Updated:** `2026-12-25`

---

## Goal & Non-Goals

### Goal
Introduce a technical cap of **100 active pending outgoing friend invitations** per user backed by a centralized backend `QuotaService` (designed to support future Ads and Paid tiers without breaking API contracts), display the user's current quota usage in a dedicated **Account Limits** card on the **Profile** tab, and optimize the `Friends` / `Invitations` lists for smooth Android scrolling at 100+ items.

### Non-Goals
- Billing, subscriptions, or rewarded-ad SDK integrations (deferred to Step 3 / `FEAT-024`; Step 1 prepares the API contract with `tier` and `upgrade_available: false`).
- Rolling 24-hour invitation velocity rate limiting or recipient search bar (deferred to Step 2 / `FEAT-023`).
- Capping accepted friends or inbound pending invitations in Step 1 (`friends_limit` remains `null`).

---

## EARS Requirements

1. **Pending Outgoing Invitation Limit (`100` per user):**
   - **WHEN** a user calls `POST /friends/invitations` (or legacy `POST /friends/`), **IF** no reverse `Pending` invitation exists from the target user AND the sender already has `>= FREE_MAX_PENDING_OUTGOING_INVITATIONS` (`100`) rows in `Friendship` where `user_id == sender.id AND status == 'Pending'`, the backend SHALL reject the request with HTTP `429 Too Many Requests` and structured detail:
     ```json
     {
       "message": "You have reached the limit of 100 pending invitations.",
       "code": "PENDING_INVITATION_LIMIT_REACHED",
       "resource": "pending_outgoing",
       "used": 100,
       "limit": 100,
       "upgrade_available": false
     }
     ```
   - **IF** a reverse `Pending` invitation already exists from the target user, **WHEN** the sender invites that user while at the `100` cap, the backend SHALL still auto-accept the friendship (since no new pending outgoing row is created).
   - **WHEN** a pending outgoing invitation is accepted, declined, or cancelled, the sender's `pending_outgoing_used` count SHALL decrement immediately, freeing a slot.

2. **Quota Visibility API & Profile Account Limits Card:**
   - **WHEN** the client calls `GET /friends/limits` (or `GET /friends/invitations`), the backend SHALL return `FriendshipLimitsRead`: `{ tier: "free", pending_outgoing_used, pending_outgoing_limit, friends_used, friends_limit, upgrade_available }`.
   - **WHILE** on the Profile tab (`app/(tabs)/profile.tsx`), the app SHALL fetch `GET /friends/limits` on mount and screen focus and render the **Account Limits** card (`testID="profile-account-limits-card"`) displaying:
     - Card title (`Account Limits` / `Limity konta`) and plan pill (`Free plan` / `Plan darmowy`, `testID="profile-limits-plan-badge"`).
     - Row label (`Pending invitations` / `Oczekujące zaproszenia`) and live ratio (`{used} / {limit}`, `testID="profile-limits-pending-count"`).
     - Horizontal progress bar (`testID="profile-limits-pending-bar"`) filled proportionally to `used / limit` using cobalt `#1E6DAC` (warning amber at `>= 80%`, danger red at `100%`).
     - Helper caption explaining that cancelling or having an invitation accepted frees up a slot.
   - **WHEN** `POST /friends/invitations` returns HTTP `429` with `code === "PENDING_INVITATION_LIMIT_REACHED"`, `app/(tabs)/friends.tsx` SHALL display a localized EN/PL alert explaining the limit and how to free slots.

3. **Android List Virtualization & Database Indexing:**
   - **WHILE** rendering the `Invitations` segment in `app/(tabs)/friends.tsx`, the app SHALL use a virtualized `SectionList` (replacing eager `<ScrollView>` `.map()`) with `React.memo` row components and tuned virtualization props (`windowSize={5}`, `initialNumToRender={12}`, `maxToRenderPerBatch={10}`, `removeClippedSubviews={Platform.OS === 'android'}`).
   - **WHILE** rendering the `Friends` segment in `app/(tabs)/friends.tsx`, the `FlatList` SHALL use a `React.memo` row component, stable `useCallback` handlers, fixed-height `getItemLayout`, and tuned virtualization props.
   - The backend `init_db()` SHALL create idempotent composite indexes `(user_id, status, created_at DESC)` and `(friend_id, status, created_at DESC)` on `friendship`.

### Permission & Edge-Case Truth Table

| Scenario | Expected Result |
| :--- | :--- |
| `pending_outgoing_used < 100` | `POST /friends/invitations` succeeds (`200 OK`) |
| `pending_outgoing_used == 100` & new target | `429 Too Many Requests` (`PENDING_INVITATION_LIMIT_REACHED`) + localized frontend alert |
| `pending_outgoing_used == 100` & mutual pending target | Auto-accept succeeds (`200 OK`, `status="Accepted"`) |
| Cancel 1 outgoing invite at `100/100` | `pending_outgoing_used` becomes `99`; next invite succeeds |
| `GET /friends/limits` fails or loading | Profile screen remains functional without crashing |

---

## UI, Platform (Web vs Android), i18n & Privacy Impact

- **UI / Styling:** Follows `STYLE-RULES.md` (`#1E6DAC` cobalt progress bar & plan pill, Light & Dark modes, Cinema & Frontier styles).
- **Web vs Android:** `removeClippedSubviews` enabled only on Android (`Platform.OS === 'android'`); `SectionList` and `FlatList` work cleanly on both Web and Android.
- **Localization (`i18n/en.json` & `i18n/pl.json`):** Full EN/PL parity for `profile.accountLimits.*` and `friends.limitReachedTitle` / `friends.limitReachedBody`.
- **Privacy / GDPR:** Uses only aggregate counts (`COUNT(*)`); zero PII or device contacts access.
