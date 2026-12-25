export const REMIND_COOLDOWN_MS = 5 * 60 * 1000;

export interface ReminderTranslateFn {
  (key: string, options?: Record<string, unknown>): string;
}

export interface FormattedReminderDueDate {
  label: string;
  isOverdue: boolean;
}

export interface ReRemindState {
  inCooldown: boolean;
  elapsedMinutes: number;
  remainingMs: number;
}

function isSameCalendarDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

/**
 * Formats a reminder due date into a concise localized label and overdue flag.
 */
export function formatReminderDueDate(
  dueDateIso: string,
  nowMs: number,
  t: ReminderTranslateFn,
  locale?: string,
): FormattedReminderDueDate {
  const date = new Date(dueDateIso);
  if (Number.isNaN(date.getTime())) {
    return { label: dueDateIso, isOverdue: false };
  }

  const timeStr =
    String(date.getHours()).padStart(2, '0') + ':' + String(date.getMinutes()).padStart(2, '0');

  if (date.getTime() < nowMs) {
    const diffMs = nowMs - date.getTime();
    const minutes = Math.max(1, Math.floor(diffMs / 60000));

    let suffix: string;
    if (minutes < 60) {
      suffix = t('reminders.agoMinutes', { count: minutes });
    } else if (minutes < 24 * 60) {
      suffix = t('reminders.agoHours', { count: Math.floor(minutes / 60) });
    } else {
      suffix = t('reminders.agoDays', { count: Math.floor(minutes / (60 * 24)) });
    }

    return {
      label: `${t('reminders.overdue')} • ${suffix}`,
      isOverdue: true,
    };
  }

  const nowDate = new Date(nowMs);
  if (isSameCalendarDay(date, nowDate)) {
    return { label: `${t('reminders.today')}, ${timeStr}`, isOverdue: false };
  }

  const tomorrowDate = new Date(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate() + 1);
  if (isSameCalendarDay(date, tomorrowDate)) {
    return { label: `${t('reminders.tomorrow')}, ${timeStr}`, isOverdue: false };
  }

  const dateStr = date.toLocaleDateString(locale, { month: 'short', day: 'numeric' });
  return { label: `${dateStr}, ${timeStr}`, isOverdue: false };
}

/**
 * Computes whether a reminder's re-remind (nudge) action is currently in cooldown.
 */
export function getReRemindState(
  lastRemindedAt: string | null | undefined,
  nowMs: number = Date.now(),
  cooldownMs: number = REMIND_COOLDOWN_MS,
): ReRemindState {
  if (!lastRemindedAt) {
    return { inCooldown: false, elapsedMinutes: 0, remainingMs: 0 };
  }

  const ts = new Date(lastRemindedAt).getTime();
  if (Number.isNaN(ts)) {
    return { inCooldown: false, elapsedMinutes: 0, remainingMs: 0 };
  }

  const elapsedMs = Math.max(0, nowMs - ts);
  const remainingMs = Math.max(0, cooldownMs - elapsedMs);
  const inCooldown = remainingMs > 0;
  const elapsedMinutes = Math.floor(elapsedMs / 60000);

  return { inCooldown, elapsedMinutes, remainingMs };
}

/**
 * Partitions reminders into active (`status !== 'Completed'`) and completed lists while preserving order.
 */
export function partitionRemindersByStatus<T extends { status: string }>(
  reminders: T[],
): { active: T[]; completed: T[] } {
  const active: T[] = [];
  const completed: T[] = [];

  for (const reminder of reminders) {
    if (reminder.status === 'Completed') {
      completed.push(reminder);
    } else {
      active.push(reminder);
    }
  }

  return { active, completed };
}
