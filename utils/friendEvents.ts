type PendingInviteCountListener = (count: number) => void;

const listeners = new Set<PendingInviteCountListener>();
let latestPendingInviteCount = 0;

function normalizePendingInviteCount(count: number): number {
  if (!Number.isFinite(count) || count <= 0) {
    return 0;
  }
  return count;
}

/**
 * Updates the cached pending incoming friend invitation count and notifies subscribers.
 * Negative or non-finite values are clamped to 0.
 */
export function emitPendingInviteCount(count: number): void {
  const normalized = normalizePendingInviteCount(count);
  latestPendingInviteCount = normalized;
  for (const listener of Array.from(listeners)) {
    listener(normalized);
  }
}

/** Returns the most recently emitted pending incoming friend invitation count. */
export function getPendingInviteCount(): number {
  return latestPendingInviteCount;
}

/** Subscribes to pending incoming friend invitation count updates and returns an unsubscribe function. */
export function onPendingInviteCount(listener: PendingInviteCountListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Returns the tab bar badge value for a pending invite count, or undefined when zero or invalid. */
export function getFriendTabBadge(count: number): number | undefined {
  return Number.isFinite(count) && count > 0 ? count : undefined;
}
