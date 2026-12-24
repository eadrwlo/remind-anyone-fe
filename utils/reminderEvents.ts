const LOCAL_REMINDER_SOURCE = 'local_reminder';
const PUSH_ANNOUNCEMENT_SOURCE = 'push_announcement';

export const REMINDERS_REFRESH_COALESCE_MS = 300;

type RefreshListener = () => void;

const listeners = new Set<RefreshListener>();
let lastEmitMs: number | null = null;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Subscribes to foreground reminder list refresh events and returns an unsubscribe function. */
export function onRemindersRefresh(listener: RefreshListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Emits a reminder list refresh event if outside the coalescing window.
 * Returns true if listeners were notified, or false if coalesced/suppressed.
 */
export function emitRemindersRefresh(nowMs: number = Date.now()): boolean {
  if (lastEmitMs !== null && nowMs - lastEmitMs < REMINDERS_REFRESH_COALESCE_MS) {
    return false;
  }

  lastEmitMs = nowMs;
  for (const listener of Array.from(listeners)) {
    listener();
  }
  return true;
}

/** Resets the refresh coalescing window state for unit tests. */
export function resetRemindersRefreshThrottleForTests(): void {
  lastEmitMs = null;
}

/**
 * Returns false for locally scheduled reminder/announcement notifications to avoid refresh loops,
 * and true for remote reminder push payloads or unknown/empty notification data.
 */
export function shouldRefreshRemindersForNotificationData(data: unknown): boolean {
  if (!isRecord(data)) {
    return true;
  }
  return data.source !== LOCAL_REMINDER_SOURCE && data.source !== PUSH_ANNOUNCEMENT_SOURCE;
}
