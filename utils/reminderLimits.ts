export interface ReminderLimits {
  tier: string;
  active_reminders_used: number;
  active_reminders_limit: number;
  total_reminders_created: number;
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

  if (upgrade_available !== undefined && typeof upgrade_available !== 'boolean') {
    return null;
  }

  return {
    tier: tier.trim(),
    active_reminders_used,
    active_reminders_limit,
    total_reminders_created,
    upgrade_available: upgrade_available ?? false,
  };
}

/**
 * Extracts structured HTTP 429 active-reminder quota details from an Axios-like error.
 * Returns `null` for non-429 errors, string details, or unrelated error codes.
 */
export function extractReminderLimitError(error: unknown): ReminderLimitErrorInfo | null {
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
  if (!isRecord(detail) || detail.code !== 'ACTIVE_REMINDER_LIMIT_REACHED') {
    return null;
  }

  const used = isNonNegativeFiniteNumber(detail.used) ? detail.used : 0;
  const limit = isNonNegativeFiniteNumber(detail.limit) ? detail.limit : 0;
  const resource =
    typeof detail.resource === 'string' && detail.resource.trim().length > 0
      ? detail.resource.trim()
      : 'active_reminders';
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
