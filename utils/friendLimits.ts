export interface FriendshipLimits {
  tier: string;
  pending_outgoing_used: number;
  pending_outgoing_limit: number;
  friends_used: number;
  friends_limit: number | null;
  upgrade_available: boolean;
}

export interface InvitationLimitErrorInfo {
  code: 'PENDING_INVITATION_LIMIT_REACHED';
  used: number;
  limit: number;
  resource: string;
  upgradeAvailable: boolean;
  message?: string;
}

export type QuotaTone = 'normal' | 'warning' | 'danger';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonNegativeFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

/**
 * Safely parses a raw API payload into a validated `FriendshipLimits` object.
 * Returns `null` when required fields are missing or have invalid types/ranges.
 */
export function parseFriendshipLimits(raw: unknown): FriendshipLimits | null {
  if (!isRecord(raw)) {
    return null;
  }

  const {
    tier,
    pending_outgoing_used,
    pending_outgoing_limit,
    friends_used,
    friends_limit,
    upgrade_available,
  } = raw;

  if (typeof tier !== 'string' || tier.trim().length === 0) {
    return null;
  }

  if (
    !isNonNegativeFiniteNumber(pending_outgoing_used) ||
    !isNonNegativeFiniteNumber(pending_outgoing_limit) ||
    !isNonNegativeFiniteNumber(friends_used)
  ) {
    return null;
  }

  let parsedFriendsLimit: number | null = null;
  if (friends_limit !== null && friends_limit !== undefined) {
    if (!isNonNegativeFiniteNumber(friends_limit)) {
      return null;
    }
    parsedFriendsLimit = friends_limit;
  }

  if (upgrade_available !== undefined && typeof upgrade_available !== 'boolean') {
    return null;
  }

  return {
    tier: tier.trim(),
    pending_outgoing_used,
    pending_outgoing_limit,
    friends_used,
    friends_limit: parsedFriendsLimit,
    upgrade_available: upgrade_available ?? false,
  };
}

/**
 * Extracts structured HTTP 429 pending-invitation quota details from an Axios-like error.
 * Returns `null` for non-429 errors, string details, or unrelated error codes.
 */
export function extractInvitationLimitError(err: unknown): InvitationLimitErrorInfo | null {
  if (!isRecord(err)) {
    return null;
  }

  const response = err.response;
  if (!isRecord(response) || response.status !== 429) {
    return null;
  }

  const data = response.data;
  if (!isRecord(data)) {
    return null;
  }

  const detail = data.detail;
  if (!isRecord(detail) || detail.code !== 'PENDING_INVITATION_LIMIT_REACHED') {
    return null;
  }

  const used = isNonNegativeFiniteNumber(detail.used) ? detail.used : 0;
  const limit = isNonNegativeFiniteNumber(detail.limit) ? detail.limit : 0;
  const resource =
    typeof detail.resource === 'string' && detail.resource.trim().length > 0
      ? detail.resource.trim()
      : 'pending_outgoing';
  const upgradeAvailable =
    typeof detail.upgrade_available === 'boolean'
      ? detail.upgrade_available
      : typeof detail.upgradeAvailable === 'boolean'
        ? detail.upgradeAvailable
        : false;
  const message =
    typeof detail.message === 'string' && detail.message.trim().length > 0
      ? detail.message.trim()
      : undefined;

  return {
    code: 'PENDING_INVITATION_LIMIT_REACHED',
    used,
    limit,
    resource,
    upgradeAvailable,
    ...(message !== undefined ? { message } : {}),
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
