## Task T-06: Cancel all `reminder-*` notifications on `signOut()`
- **Depends on:** `T-03`
- **Allowed files (edit ONLY these):**
  - `context/AuthContext.tsx`
- **Read-only reference files:**
  - `services/notifications.ts`
- **Requirement refs:** `REQ-006-10`

### Goal
Ensure signing out cancels all scheduled `reminder-*` local notifications on Android without affecting unrelated notifications or non-Android platforms.

### Pre-Verified Signatures & Imports
```ts
// Add import near lines 2–3 (next to api and Storage):
import { cancelAllReminderNotificationsAsync } from '../services/notifications';
```

Existing anchor in `context/AuthContext.tsx` (lines 69–76):
```ts
    const signOut = async () => {
        try {
            await cancelAllReminderNotificationsAsync();
            await Storage.deleteItem('token');
            setUser(null);
        } catch (e) {
            console.error('Sign out failed', e);
        }
    };
```

### Contract / Edge Cases
- `cancelAllReminderNotificationsAsync()` internally guards `Platform.OS !== 'android'` and catches errors, so it never blocks `Storage.deleteItem('token')` or `setUser(null)`.
- Only scheduled notifications whose identifier starts with `'reminder-'` are cancelled.

### Do NOT
- Do not modify files outside **Allowed files**.
- Do not alter `loadUser()`, `signIn()`, or `AuthContextType`.
- Do not call `Notifications.cancelAllScheduledNotificationsAsync()` directly.

### Verification Gate (must pass before finishing)
- Command: `npx tsc --noEmit && npm run lint`
- Expected: exit code 0 (if `npm run lint` reports any pre-existing unrelated issues, report them explicitly without fixing unrelated files).
- Return: short summary of changed lines and gate result (≤10 lines).
