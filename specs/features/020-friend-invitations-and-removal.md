# Feature Spec: Friend Invitations (Accept / Decline / Cancel) & Remove Friend

## Metadata

- **Feature ID:** `FEAT-020`
- **Status:** `Implemented`
- **Owner:** `remind-anyone-fe` (+ `remind-anyone-be-fastapi`)
- **Last Updated:** `2026-12-25`

---

## Goal & Non-Goals

### Goal
Replace instant auto-adding of friends with a consent-based **Friend Invitation workflow** and add **Remove Friend** support, using a single-table `Friendship` design (1 row per new pair, no mirror row, no separate `FriendInvitation` table) and **Option 2 UI** (`Friends` | `Invitations` full-width `SegmentedSwipeToggle`).

### Non-Goals
- Push notifications for friend invitations or removals (deferred to a future iteration).
- Blocking users permanently from re-inviting.
- Accessing device contacts (`expo-contacts` remains strictly absent per `specs/CONSTITUTION.md`).

---

## EARS Requirements

1. **Single-Table `Friendship` Data Model (No Mirror Row):**
   - The `Friendship` table SHALL include `status: FriendshipStatus` (`Pending` | `Accepted` | `Removed`, PostgreSQL migration `DEFAULT 'Accepted'`) and `removed_by: Optional[int]` (`foreign_key="user.id"`, nullable).
   - **WHEN** User A invites User B (`POST /friends/invitations` or legacy `POST /friends/`), the backend SHALL insert a single row `(user_id=A, friend_id=B, status='Pending', removed_by=None)` — never inserting a mirror row.
   - **IF** User B already has a `Pending` invitation to User A (`(user_id=B, friend_id=A, status='Pending')`), **WHEN** User A invites User B, the backend SHALL automatically update that row to `status='Accepted'` (mutual invite auto-accept) and return it.
   - **IF** a `Removed` row exists between User A and User B, **WHEN** either user sends a new invitation, the backend SHALL replace it with a fresh `(user_id=sender, friend_id=recipient, status='Pending', removed_by=None)` row.

2. **Accept, Decline, Cancel, and Remove Actions:**
   - **WHEN** recipient User B calls `POST /friends/invitations/{sender_id}/accept`, the backend SHALL verify a `Pending` row `(user_id=sender_id, friend_id=B)` exists (`404` otherwise) and update `status='Accepted'` (no mirror row inserted).
   - **WHEN** recipient User B calls `POST /friends/invitations/{sender_id}/decline`, the backend SHALL verify a `Pending` row `(user_id=sender_id, friend_id=B)` exists (`404` otherwise) and delete it.
   - **WHEN** sender User A calls `DELETE /friends/invitations/{recipient_id}`, the backend SHALL verify a `Pending` row `(user_id=A, friend_id=recipient_id)` exists (`404` otherwise) and delete it.
   - **WHEN** either friend calls `DELETE /friends/{friend_id}`, the backend SHALL verify an `Accepted` friendship exists between `current_user.id` and `friend_id` (`404` otherwise) and mark all matching row(s) between the pair as `status='Removed'` and `removed_by=current_user.id`.

3. **Accepted-Only Enforcement (`GET /friends/` & `POST /reminders/`):**
   - **WHEN** `GET /friends/` is called, the backend SHALL return deduplicated `UserRead` records for users connected by `status == 'Accepted'` in either direction (`(user_id == me)` OR `(friend_id == me)`), ensuring legacy 2-row friendships never appear twice.
   - **WHEN** `POST /reminders/` is called, the backend SHALL allow sending reminders ONLY if an `Accepted` friendship exists in either direction (`400` if `Pending`, `Removed`, or nonexistent).

4. **Frontend Option 2 UI (`Friends` | `Invitations` Swipe Toggle):**
   - **WHILE** on the Friends tab (`app/(tabs)/friends.tsx`), the user SHALL see a full-width `SegmentedSwipeToggle` switching between `Friends (n)` (`testID="friends-tab-friends"`) and `Invitations (n)` (`testID="friends-tab-invitations"`, displaying `incoming.length + outgoing.length` — total pending invitations shown in that tab), whereas the Friends bottom `tabBarBadge` in `app/(tabs)/_layout.tsx` displays strictly `incoming.length` (actionable incoming requests only).
   - **WHILE** on the `Friends` segment:
     - Shows the Invite input card (`Email or Username` + `Invite` button, `testID="friends-invite-input"` / `testID="friends-invite-submit"`).
     - Lists accepted friends with `UserAvatar` (44px), `username`, `email`, and a subtle Remove friend button (`testID="friend-remove-${id}"`) that prompts a confirmation alert before calling `DELETE /friends/${id}`.
   - **WHILE** on the `Invitations` segment:
     - Shows `INCOMING (n)` cards with `UserAvatar`, `username`, `email`, cobalt `Accept` pill (`testID="friend-invite-accept-${userId}"`), and outlined `Decline` pill (`testID="friend-invite-decline-${userId}"`).
     - Shows `SENT (n)` cards with `UserAvatar`, `username`, `"Pending"` label, and outlined `Cancel` pill (`testID="friend-invite-cancel-${userId}"`).
     - Shows an empty state when there are no incoming or sent invitations.
   - **WHEN** the user has `>= 1` incoming pending invitations, the Friends tab icon in `app/(tabs)/_layout.tsx` SHALL display a `tabBarBadge` with the pending count (cleared when 0).

### Permission & Edge-Case Truth Table

| Scenario | Endpoint | Expected Result |
| :--- | :--- | :--- |
| Invite self | `POST /friends/invitations` | `400 Bad Request` |
| Invite nonexistent user | `POST /friends/invitations` | `404 Not Found` |
| Invite already-accepted friend | `POST /friends/invitations` | `400 Bad Request` (`"Already friends"`) |
| Duplicate pending outgoing invite | `POST /friends/invitations` | `409 Conflict` (`"Invitation already sent"`) |
| Mutual pending invite (B invites A while A→B pending) | `POST /friends/invitations` | `200 OK` with `status="Accepted"` |
| Accept non-pending / wrong caller | `POST /friends/invitations/{sender_id}/accept` | `404 Not Found` |
| Decline pending invite as recipient | `POST /friends/invitations/{sender_id}/decline` | `200 OK` (`{ ok: true }`) |
| Cancel pending invite as sender | `DELETE /friends/invitations/{recipient_id}` | `200 OK` (`{ ok: true }`) |
| Remove accepted friend | `DELETE /friends/{friend_id}` | `200 OK` (`{ ok: true }`, sets `status="Removed"`, `removed_by=me`) |
| Send reminder to Pending or Removed user | `POST /reminders/` | `400 Bad Request` (`"You can only send reminders to friends"`) |

---

## API & Data Contract

- `GET /friends/` -> `List[UserRead]` (accepted friends, deduplicated)
- `GET /friends/invitations` -> `{ incoming: FriendInvitationRead[], outgoing: FriendInvitationRead[] }` where `FriendInvitationRead` has `{ user: UserRead, status: "Pending" | "Accepted", created_at: datetime }`
- `POST /friends/invitations` (and legacy `POST /friends/`): body `{ friend_email_or_username: str }` -> `FriendInvitationRead` (`status="Pending"` or `"Accepted"` on mutual invite)
- `POST /friends/invitations/{sender_id}/accept` -> `FriendInvitationRead`
- `POST /friends/invitations/{sender_id}/decline` -> `{ ok: true }`
- `DELETE /friends/invitations/{recipient_id}` -> `{ ok: true }`
- `DELETE /friends/{friend_id}` -> `{ ok: true }`

---

## UI, Platform (Web vs Android), i18n & Privacy Impact

- **UI / Styling:** Follows `STYLE-RULES.md` (`#1E6DAC` cobalt accent for `Accept`, Light & Dark modes, Cinema & Frontier styles, reuses `SegmentedSwipeToggle` and `UserAvatar`).
- **Web vs Android:** Confirmation dialog on Remove Friend uses `window.confirm` on Web (`Platform.OS === 'web'`) and `Alert.alert` on native so both platforms work seamlessly.
- **Localization (`i18n/en.json` & `i18n/pl.json`):** Full EN/PL parity for all `friends.*` keys (`invite`, `inviting`, `invitationSent`, `friendAddedMutual`, `tabFriends`, `tabInvitations`, `incomingSection`, `sentSection`, `accept`, `decline`, `cancel`, `pending`, `noInvitations`, `removeFriend`, `removeConfirmTitle`, `removeConfirmBody`, `removeConfirmAction`, `cancelAction`).
- **Privacy / GDPR:** Zero device contacts access; improves consent/privacy by preventing unsolicited friend additions and allowing users to remove friends anytime.
