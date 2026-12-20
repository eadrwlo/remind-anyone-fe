## Task T-03: Implement Android Level 1 notification service helpers
- **Depends on:** `T-01`, `T-02`
- **Allowed files (edit ONLY these):**
  - `services/notifications.ts`
- **Read-only reference files:**
  - `utils/notificationSchedule.ts`
  - `i18n/index.ts`
  - `services/api.ts`
- **Requirement refs:** `REQ-006-05`..`REQ-006-11`, `TC-02`..`TC-12`

### Goal
Extend `services/notifications.ts` with the Android Level 1 channel, scheduling, cancellation, reconciliation, and incoming-push handlers while preserving the existing `setNotificationHandler`, `'default'` channel setup, `registerForPushNotificationsAsync()`, and `sendTokenToBackend()`.

### Pre-Verified Signatures & Imports
```ts
// Existing imports to keep:
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import api from './api';

// New imports (verified paths):
import i18n from '../i18n';
import {
  SchedulableReminder,
  computeReminderTriggerDate,
  getReminderNotificationId,
  isReminderNotificationId,
} from '../utils/notificationSchedule';

// Required exports (9 total):
export const REMINDER_LEVEL_1_CHANNEL_ID = 'reminders-level-1';
export const LOCAL_REMINDER_SOURCE = 'local_reminder';

export async function ensureReminderNotificationChannelAsync(): Promise<void>;
export async function scheduleReminderNotificationAsync(reminder: SchedulableReminder): Promise<string | null>;
export async function cancelReminderNotificationAsync(reminderId: number): Promise<void>;
export async function cancelAllReminderNotificationsAsync(): Promise<void>;
export async function syncReminderNotificationsFromListAsync(reminders: SchedulableReminder[], currentUserId: number): Promise<void>;
export async function syncIncomingReminderNotificationsAsync(currentUserId: number): Promise<void>;
export async function handleIncomingPushNotificationAsync(notification: Notifications.Notification, currentUserId: number): Promise<void>;
```

### Contract / Edge Cases
- **Every exported async helper** starts with `if (Platform.OS !== 'android') return;` (or `return null;`) and wraps Expo/API calls in `try { ... } catch (error) { console.error(...); }`.
- **`registerForPushNotificationsAsync()`:** Keep existing `'default'` channel (`AndroidImportance.MAX`, `vibrationPattern: [0, 250, 250, 250]`, `lightColor: '#FF231F7C'`) unchanged; also call `await ensureReminderNotificationChannelAsync();` inside `if (Platform.OS === 'android')`.
- **`ensureReminderNotificationChannelAsync()`:** Set channel `REMINDER_LEVEL_1_CHANNEL_ID` with `{ name: i18n.t('notifications.channelName'), importance: Notifications.AndroidImportance.DEFAULT, lightColor: '#1E6DAC' }`.
- **`scheduleReminderNotificationAsync(reminder)`:**
  - Return `null` if `reminder.status === 'Completed'`.
  - Compute `triggerDate = computeReminderTriggerDate(reminder.due_date)`. If `!triggerDate`, call `await cancelReminderNotificationAsync(reminder.id)` and return `null`.
  - Check `(await Notifications.getPermissionsAsync()).status === 'granted'`; if not, return `null`.
  - Call `await ensureReminderNotificationChannelAsync()`.
  - Deduplicate via cancel-then-schedule using `identifier = getReminderNotificationId(reminder.id)`: call `cancelScheduledNotificationAsync(identifier)` then `scheduleNotificationAsync({ identifier, content: { title: i18n.t('notifications.localTitle', { title: reminder.title }), body: reminder.description?.trim() ? reminder.description.trim() : i18n.t('notifications.localBodyDue', { time: new Date(reminder.due_date).toLocaleString() }), sound: 'default', data: { reminderId: reminder.id, source: LOCAL_REMINDER_SOURCE, severity: reminder.severity } }, trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: triggerDate, channelId: REMINDER_LEVEL_1_CHANNEL_ID } })`.
  - Return `identifier`.
- **`cancelReminderNotificationAsync(reminderId)`:** Cancel `getReminderNotificationId(reminderId)`.
- **`cancelAllReminderNotificationsAsync()`:** Fetch `getAllScheduledNotificationsAsync()`, cancel only items where `isReminderNotificationId(item.identifier)`.
- **`syncReminderNotificationsFromListAsync(reminders, currentUserId)`:** Keep active incoming future reminders (`recipient_id === currentUserId && status !== 'Completed' && computeReminderTriggerDate(due_date) !== null`); cancel scheduled `reminder-*` items not in `desiredIds`; schedule each active incoming reminder.
- **`syncIncomingReminderNotificationsAsync(currentUserId)`:** `const response = await api.get<SchedulableReminder[]>('/reminders/');` then call `syncReminderNotificationsFromListAsync(response.data, currentUserId)`.
- **`handleIncomingPushNotificationAsync(notification, currentUserId)`:** If `data?.source === LOCAL_REMINDER_SOURCE`, return immediately. If `typeof data?.reminderId === 'number'`, `typeof data?.title === 'string'`, `typeof data?.due_date === 'string'`, and `data?.severity` is `'Low' | 'Medium' | 'High'`, schedule that reminder directly (`status: 'Created'`, `creator_id: 0`, `recipient_id: currentUserId`, optional string `description`); otherwise call `syncIncomingReminderNotificationsAsync(currentUserId)`.

### Do NOT
- Do not modify files outside **Allowed files**.
- Do not call `GET /reminders/:id` (endpoint does not exist; use `GET /reminders/`).
- Do not pass a bare `Date` object as `trigger` (use `SchedulableTriggerInputTypes.DATE`).
- Do not use `useTranslation()` (use `i18n.t(...)` from `../i18n`).
- Do not install `expo-task-manager` or modify `package.json` / `android/`.

### Verification Gate (must pass before finishing)
- Command:
  ```bash
  npx tsc --noEmit && node -e '
    const fs = require("fs");
    const src = fs.readFileSync("services/notifications.ts", "utf8");
    const expected = [
      "REMINDER_LEVEL_1_CHANNEL_ID",
      "LOCAL_REMINDER_SOURCE",
      "ensureReminderNotificationChannelAsync",
      "scheduleReminderNotificationAsync",
      "cancelReminderNotificationAsync",
      "cancelAllReminderNotificationsAsync",
      "syncReminderNotificationsFromListAsync",
      "syncIncomingReminderNotificationsAsync",
      "handleIncomingPushNotificationAsync",
    ];
    const missing = expected.filter((name) => !new RegExp(`export\\s+(const|async\\s+function)\\s+${name}\\b`).test(src));
    if (missing.length) throw new Error("Missing exports: " + missing.join(", "));
    console.log("PASS: all 9 exports found");
  '
  ```
- Expected: exit code 0, prints `PASS: all 9 exports found`.
- Return: short summary of changed files and gate result (≤10 lines).
