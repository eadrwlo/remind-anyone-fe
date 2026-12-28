export interface ReminderLimits {
  tier: string;
  active_reminders_used: number;
  active_reminders_limit: number;
  total_reminders_created: number;
  reminder_quota_used: number;
  reminder_quota_limit: number;
  friends_used: number;
  friends_limit: number;
  upgrade_available: boolean;
}

export interface ReminderLimitErrorInfo {
  code: string;
  resource: string;
  used: number;
  limit: number;
  message: string;
  upgrade_available: boolean;
}

export type QuotaTone = 'normal' | 'warning' | 'danger';

const DEFAULT_ACTIVE_REMINDERS_LIMIT = 10;
const DEFAULT_REMINDER_QUOTA_LIMIT = 100;
const DEFAULT_FRIENDS_LIMIT = 10;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonNegativeFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

/**
 * Safely parses a raw API payload into a validated `ReminderLimits` object.
 * Returns `null` when required fields are missing or have invalid types/ranges.
 */
export function parseReminderLimits(data: unknown): ReminderLimits | null {
  if (!isRecord(data)) {
    return null;
  }

  const {
    tier,
    active_reminders_used,
    active_reminders_limit,
    total_reminders_created,
    reminder_quota_used,
    reminder_quota_limit,
    friends_used,
    friends_limit,
    upgrade_available,
  } = data;

  if (typeof tier !== 'string' || tier.trim().length === 0) {
    return null;
  }

  if (
    !isNonNegativeFiniteNumber(active_reminders_used) ||
    !isNonNegativeFiniteNumber(active_reminders_limit) ||
    !isNonNegativeFiniteNumber(total_reminders_created)
  ) {
    return null;
  }

  if (
    (reminder_quota_used !== undefined && !isNonNegativeFiniteNumber(reminder_quota_used)) ||
    (reminder_quota_limit !== undefined && !isNonNegativeFiniteNumber(reminder_quota_limit)) ||
    (friends_used !== undefined && !isNonNegativeFiniteNumber(friends_used)) ||
    (friends_limit !== undefined && !isNonNegativeFiniteNumber(friends_limit))
  ) {
    return null;
  }

  if (upgrade_available !== undefined && typeof upgrade_available !== 'boolean') {
    return null;
  }

  return {
    tier: tier.trim(),
    active_reminders_used,
    active_reminders_limit,
    total_reminders_created,
    reminder_quota_used: reminder_quota_used ?? total_reminders_created,
    reminder_quota_limit: reminder_quota_limit ?? DEFAULT_REMINDER_QUOTA_LIMIT,
    friends_used: friends_used ?? 0,
    friends_limit: friends_limit ?? DEFAULT_FRIENDS_LIMIT,
    upgrade_available: upgrade_available ?? false,
  };
}

function extractLimitErrorByCodes(
  error: unknown,
  allowedCodes: ReadonlyArray<string>,
  defaultResource: string,
): ReminderLimitErrorInfo | null {
  if (!isRecord(error)) {
    return null;
  }

  const response = error.response;
  if (!isRecord(response) || response.status !== 429) {
    return null;
  }

  const data = response.data;
  if (!isRecord(data)) {
    return null;
  }

  const detail = data.detail;
  if (!isRecord(detail) || typeof detail.code !== 'string' || !allowedCodes.includes(detail.code)) {
    return null;
  }

  const used = isNonNegativeFiniteNumber(detail.used) ? detail.used : 0;
  const limit = isNonNegativeFiniteNumber(detail.limit) ? detail.limit : 0;
  const resource =
    typeof detail.resource === 'string' && detail.resource.trim().length > 0
      ? detail.resource.trim()
      : defaultResource;
  const upgrade_available =
    typeof detail.upgrade_available === 'boolean' ? detail.upgrade_available : false;
  const message =
    typeof detail.message === 'string' && detail.message.trim().length > 0
      ? detail.message.trim()
      : '';

  return {
    code: detail.code,
    resource,
    used,
    limit,
    message,
    upgrade_available,
  };
}

/**
 * Extracts structured HTTP 429 reminder limit/quota details from an Axios-like error.
 * Returns `null` for non-429 errors, string details, or unrelated error codes.
 */
export function extractReminderLimitError(error: unknown): ReminderLimitErrorInfo | null {
  return extractLimitErrorByCodes(
    error,
    ['ACTIVE_REMINDER_LIMIT_REACHED', 'REMINDER_QUOTA_REACHED'],
    'active_reminders',
  );
}

/**
 * Extracts structured HTTP 429 friends limit details from an Axios-like error.
 * Returns `null` for non-429 errors, string details, or unrelated error codes.
 */
export function extractFriendLimitError(error: unknown): ReminderLimitErrorInfo | null {
  return extractLimitErrorByCodes(error, ['FRIENDS_LIMIT_REACHED'], 'friends');
}

/**
 * Computes a quota usage ratio clamped to `[0, 1]`. Returns `0` when `limit <= 0` or inputs are non-finite.
 */
export function getQuotaProgressRatio(used: number, limit: number): number {
  if (!Number.isFinite(used) || !Number.isFinite(limit) || limit <= 0) {
    return 0;
  }
  return Math.min(1, Math.max(0, used / limit));
}

/**
 * Maps quota usage to a visual severity tone: `danger` at >=100%, `warning` at >=80%, otherwise `normal`.
 */
export function getQuotaTone(used: number, limit: number): QuotaTone {
  const ratio = getQuotaProgressRatio(used, limit);
  if (ratio >= 1) {
    return 'danger';
  }
  if (ratio >= 0.8) {
    return 'warning';
  }
  return 'normal';
}

export const FREE_PLAN_DEFAULTS = {
  activeRemindersLimit: DEFAULT_ACTIVE_REMINDERS_LIMIT,
  reminderQuotaLimit: DEFAULT_REMINDER_QUOTA_LIMIT,
  friendsLimit: DEFAULT_FRIENDS_LIMIT,
} as const;
