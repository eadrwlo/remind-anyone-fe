# Feature Spec 003: Friends

## Overview
Covers listing a user's friends and manually adding friends by email or username, without accessing device contacts.

## Source Files
- `app/(tabs)/friends.tsx`
- `package.json`
- `app.json`

## API Endpoints & Data Contracts
- `GET /friends/`
  - Response: `Friend[]` where `Friend` has `{ id: number, email: string, username: string, full_name?: string | null, picture?: string | null }`
- `POST /friends/`
  - Request body: `{ friend_email_or_username: string }`
  - Error response: may include `{ detail: string }`

## Acceptance Criteria

### 1. Listing Friends (`app/(tabs)/friends.tsx`)
- **Given** the user navigates to the Friends tab
- **When** the screen focuses
- **Then** `GET /friends/` is called and the returned friends are rendered in a `FlatList`, each showing the friend's profile photo via `UserAvatar` (falling back to a cobalt initial badge when `picture` is missing or blank), `username`, and `email`.
- **Given** `GET /friends/` returns an empty list
- **Then** an empty-state card (`friends.empty`) is displayed.

### 2. Adding Friends Manually by Email or Username (`app/(tabs)/friends.tsx`)
- **Given** the friend input field is empty
- **When** the user taps the Add button
- **Then** no API request is made (`if (!newFriendEmail) return;`).
- **Given** the user enters an email or username (`autoCapitalize="none"`) and taps Add
- **When** `POST /friends/` is called with `{ friend_email_or_username: newFriendEmail }`
- **Then** on success, an `Alert` confirmation is shown, the input is cleared, and `GET /friends/` is re-fetched.
- **When** `POST /friends/` fails
- **Then** an `Alert` is shown with `e.response?.data?.detail` (or fallback `friends.alertErrorBody`).

### 3. No Device Contacts Invariant
- **Invariant**: The app does NOT read, import, or request permission for device contacts.
  - `expo-contacts` is not present in `package.json` dependencies.
  - No contacts permissions or `Contacts` API calls exist in `app.json` or `app/(tabs)/friends.tsx`.
  - Friends can only be added by manually entering an email address or username.
