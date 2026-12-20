export const ONE_HOUR_MS = 60 * 60 * 1000;
export const ONE_DAY_MS = 24 * ONE_HOUR_MS;
export const LOCAL_REMINDER_ID_PREFIX = 'reminder-';

export interface SchedulableReminder {
  id: number;
  title: string;
  description?: string;
  due_date: string;
  severity: 'Low' | 'Medium' | 'High';
  status: 'Created' | 'Completed';
  creator_id: number;
  recipient_id: number;
}

export function getReminderNotificationId(reminderId: number): string {
  return `${LOCAL_REMINDER_ID_PREFIX}${reminderId}`;
}

export function isReminderNotificationId(identifier: string): boolean {
  return identifier.startsWith(LOCAL_REMINDER_ID_PREFIX);
}

export function computeReminderTriggerDate(dueDateIso: string, now?: Date): Date | null {
  const dueMs = new Date(dueDateIso).getTime();
  const nowMs = (now ?? new Date()).getTime();
  if (Number.isNaN(dueMs) || Number.isNaN(nowMs)) {
    return null;
  }

  const remainingMs = dueMs - nowMs;
  if (remainingMs <= 0) {
    return null;
  }
  if (remainingMs > ONE_DAY_MS) {
    return new Date(dueMs - ONE_DAY_MS);
  }
  if (remainingMs > ONE_HOUR_MS) {
    return new Date(dueMs - ONE_HOUR_MS);
  }
  return new Date(dueMs);
}