## Task T-04: Wire Android notification & AppState listeners in `app/_layout.tsx`
- **Depends on:** `T-03`
- **Allowed files (edit ONLY these):**
  - `app/_layout.tsx`
- **Read-only reference files:**
  - `services/notifications.ts`
- **Requirement refs:** `REQ-006-07`, `REQ-006-08`, `REQ-006-11`

### Goal
In `RootLayoutNav` (`app/_layout.tsx`), extend the existing `useEffect([user])` hook to perform Android-only initial reconciliation, cold-start notification response check, foreground push handling, notification tap reconciliation, `AppState` `'active'` reconciliation, and listener cleanup.

### Pre-Verified Signatures & Imports
Existing lines in `app/_layout.tsx`:
```ts
// Line 9 (update to include AppState):
import { AppState, Platform } from 'react-native';
// Add:
import * as Notifications from 'expo-notifications';
// Line 16 (update existing import):
import {
  handleIncomingPushNotificationAsync,
  registerForPushNotificationsAsync,
  syncIncomingReminderNotificationsAsync,
} from '@/services/notifications';
```

Existing anchor (lines 74–78):
```ts
  useEffect(() => {
    if (user) {
      registerForPushNotificationsAsync().then((token) => !!token);
    }
  }, [user]);
```

### Contract / Edge Cases
- Keep `if (!user) return;` and `registerForPushNotificationsAsync().then((token) => !!token);` running on all platforms as before.
- Only when `Platform.OS === 'android'`:
  1. Call `void syncIncomingReminderNotificationsAsync(user.id);` on mount / user change.
  2. Check `const lastResponse = Notifications.getLastNotificationResponse();` — if truthy, call `void syncIncomingReminderNotificationsAsync(user.id);`.
  3. Subscribe `receivedSub = Notifications.addNotificationReceivedListener((notification) => { void handleIncomingPushNotificationAsync(notification, user.id); });`.
  4. Subscribe `responseSub = Notifications.addNotificationResponseReceivedListener(() => { void syncIncomingReminderNotificationsAsync(user.id); });`.
  5. Subscribe `appStateSub = AppState.addEventListener('change', (nextState) => { if (nextState === 'active') { void syncIncomingReminderNotificationsAsync(user.id); } });`.
  6. Return cleanup calling `receivedSub.remove()`, `responseSub.remove()`, and `appStateSub.remove()`.
- On Web / iOS (`Platform.OS !== 'android'`), register zero listeners and do not call `getLastNotificationResponse()`.

### Do NOT
- Do not modify files outside **Allowed files**.
- Do not change navigation routes, theming, fonts, splash screen, or `StatusBar` behavior.
- Do not forget `.remove()` cleanup for all 3 subscriptions.

### Verification Gate (must pass before finishing)
- Command: `npx tsc --noEmit`
- Expected: exit code 0, zero errors.
- Return: short summary of changed lines and gate result (≤10 lines).
