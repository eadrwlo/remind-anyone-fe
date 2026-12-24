# Feature Spec 002: Reminders & Notifications

## Overview
Covers viewing incoming and outgoing reminders, creating reminders for friends, completing incoming reminders, deleting outgoing reminders, and registering Expo Push Tokens (with FCM on Android) with the backend.

## Source Files
- `app/(tabs)/index.tsx`
- `app/reminders/create.tsx`
- `app/_layout.tsx`
- `services/notifications.ts`
- `app.json`

## API Endpoints & Data Contracts
- `GET /reminders/`
  - Response: `Reminder[]` where `Reminder` has `{ id: number, title: string, description?: string, due_date: string, severity: 'Low' | 'Medium' | 'High', status: 'Created' | 'Completed', creator_id: number, recipient_id: number }`
- `POST /reminders/`
  - Request body: `{ title: string, description: string, due_date: string (ISO-8601), severity: 'Low' | 'Medium' | 'High', recipient_id: number }`
- `PUT /reminders/:id`
  - Request body: `{ status: 'Completed' }`
- `DELETE /reminders/:id`
- `GET /friends/`
  - Used by `app/reminders/create.tsx` to populate recipient choices (`{ id: number, username: string }[]`)
- `PUT /auth/me/device-token`
  - Request body: `{ token: string }`

## Acceptance Criteria

### 1. Incoming & Outgoing Reminder Tabs (`app/(tabs)/index.tsx`)
- **Given** the user is on or navigates to the Reminders tab
- **When** the screen gains focus (including initial mount and returning from `/reminders/create`) or the user pulls to refresh (`RefreshControl`)
- **Then** `GET /reminders/` is called and the list updates.
- **Given** the user creates a reminder in `/reminders/create` and returns to the Reminders screen
- **When** the Reminders screen regains focus
- **Then** the newly created reminder appears in the `Outgoing` (`'sent'`) tab without manual refresh.
- **Given** the `Incoming` (`'received'`) tab is active (default)
- **When** reminders are rendered
- **Then** only reminders with `r.recipient_id === user?.id` are displayed.
- **Given** the `Outgoing` (`'sent'`) tab is active
- **When** reminders are rendered
- **Then** only reminders with `r.creator_id === user?.id` are displayed.
- **Given** a reminder list for the active tab is empty
- **Then** an empty-state card (`reminders.empty`) is displayed.

### 2. Creating Reminders for Friends (`app/reminders/create.tsx`)
- **Given** the user taps the `+` FAB on the Reminders screen
- **Then** `/reminders/create` opens as a modal (`presentation: 'modal'` in `app/_layout.tsx`) and fetches friends via `GET /friends/`.
- **When** the form initializes
- **Then** `due_date` defaults to 24 hours from the current time (`tomorrow`) and `severity` defaults to `'Medium'`.
- **Given** the user is on Web (`Platform.OS === 'web'`)
- **Then** due date/time is edited via an HTML `<input type="datetime-local">`.
- **Given** the user is on a native platform
- **Then** due date/time is edited via `@react-native-community/datetimepicker` (on Android, picking a date opens the time picker).
- **Given** `title` is empty or `selectedFriendId` is `null`
- **When** the user submits the form
- **Then** an `Alert` is shown and no API request is sent.
- **Given** `title` and `selectedFriendId` are provided
- **When** the user taps Send
- **Then** `POST /reminders/` is called with `{ title, description, due_date: date.toISOString(), severity, recipient_id: selectedFriendId }` and `router.back()` navigates back on success (or displays an `Alert` on failure).

### 3. Completing Incoming Reminders (`app/(tabs)/index.tsx`)
- **Given** the `Incoming` (`'received'`) tab is active and a reminder has `status !== 'Completed'`
- **When** the user taps the checkmark action button
- **Then** `PUT /reminders/${id}` is called with `{ status: 'Completed' }` and `GET /reminders/` is re-fetched; completed reminders display a filled checkmark icon and hide the complete action button.

### 4. Deleting Outgoing Reminders (`app/(tabs)/index.tsx`)
- **Given** the `Outgoing` (`'sent'`) tab is active
- **When** the user taps the trash action button on a reminder
- **Then** `DELETE /reminders/${id}` is called and `GET /reminders/` is re-fetched.

### 5. Push Notifications & Device Token Registration (`services/notifications.ts`, `app/_layout.tsx`, `app.json`)
- **Given** an authenticated `user` is present in `RootLayoutNav` (`app/_layout.tsx`)
- **When** the `user` effect runs
- **Then** `registerForPushNotificationsAsync()` is invoked.
- **Given** the platform is Android (`Platform.OS === 'android'`)
- **Then** notification channel `'default'` is configured with `AndroidImportance.MAX`, vibration pattern `[0, 250, 250, 250]`, and `lightColor: '#FF231F7C'`, backed by FCM configuration (`android.googleServicesFile: "./google-services.json"` in `app.json`).
- **Given** `Device.isDevice` is true
- **When** notification permissions are checked/requested and granted
- **Then** `Notifications.getExpoPushTokenAsync()` retrieves the Expo Push Token and `PUT /auth/me/device-token` sends `{ token }` to the backend.
- **Given** `Device.isDevice` is false or permissions are not granted
- **Then** no Expo Push Token is registered with the backend.
