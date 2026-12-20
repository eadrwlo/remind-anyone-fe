## Task T-05: Sync and cancel notifications in `app/(tabs)/index.tsx`
- **Depends on:** `T-03`
- **Allowed files (edit ONLY these):**
  - `app/(tabs)/index.tsx`
- **Read-only reference files:**
  - `services/notifications.ts`
- **Requirement refs:** `REQ-006-08`, `REQ-006-09`

### Goal
Reconcile scheduled Android local notifications whenever `fetchReminders()` succeeds and cancel the reminder's scheduled notification immediately after `markCompleted(id)` succeeds on the backend.

### Pre-Verified Signatures & Imports
```ts
// Add import near line 14 (next to `import api from '@/services/api';`):
import {
  cancelReminderNotificationAsync,
  syncReminderNotificationsFromListAsync,
} from '@/services/notifications';
```

Existing anchors in `app/(tabs)/index.tsx`:
```ts
  // Lines 50–60:
  const fetchReminders = async () => {
    try {
      setLoading(true);
      const response = await api.get('/reminders/');
      setReminders(response.data);
      // <-- add sync here when user exists
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  // Lines 71–78:
  const markCompleted = async (id: number) => {
    try {
      await api.put(`/reminders/${id}`, { status: 'Completed' });
      // <-- await cancelReminderNotificationAsync(id) here
      fetchReminders();
    } catch (e) {
      console.error(e);
    }
  };
```

### Contract / Edge Cases
- In `fetchReminders()`: after `setReminders(response.data);`, guard `if (user) { void syncReminderNotificationsFromListAsync(response.data, user.id); }`.
- In `markCompleted(id)`: after `await api.put(\`/reminders/\${id}\`, { status: 'Completed' });`, run `await cancelReminderNotificationAsync(id);` before `fetchReminders();`.
- Keep `deleteReminder(id)` unchanged (it already calls `fetchReminders()`, which reconciles removals).
- Safe on Web/iOS because both helpers early-return outside Android.

### Do NOT
- Do not modify files outside **Allowed files**.
- Do not alter UI layout, theme styles, tabs, or `FlatList` rendering.
- Do not cancel the notification before `PUT /reminders/${id}` succeeds.

### Verification Gate (must pass before finishing)
- Command: `npx tsc --noEmit`
- Expected: exit code 0, zero errors.
- Return: short summary of changed lines and gate result (≤10 lines).
