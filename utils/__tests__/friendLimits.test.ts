import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { describe, it } from 'node:test';

const require = createRequire(import.meta.url);
const {
  parseFriendshipLimits,
  extractInvitationLimitError,
  getQuotaProgressRatio,
  getQuotaTone,
} = require('../friendLimits.ts') as typeof import('../friendLimits');

describe('parseFriendshipLimits', () => {
  it('parses a valid payload with null friends_limit', () => {
    const parsed = parseFriendshipLimits({
      tier: 'free',
      pending_outgoing_used: 12,
      pending_outgoing_limit: 100,
      friends_used: 5,
      friends_limit: null,
      upgrade_available: false,
    });

    assert.deepEqual(parsed, {
      tier: 'free',
      pending_outgoing_used: 12,
      pending_outgoing_limit: 100,
      friends_used: 5,
      friends_limit: null,
      upgrade_available: false,
    });
  });

  it('parses a valid payload with numeric friends_limit and upgrade_available=true', () => {
    const parsed = parseFriendshipLimits({
      tier: 'pro',
      pending_outgoing_used: 0,
      pending_outgoing_limit: 500,
      friends_used: 42,
      friends_limit: 1000,
      upgrade_available: true,
    });

    assert.deepEqual(parsed, {
      tier: 'pro',
      pending_outgoing_used: 0,
      pending_outgoing_limit: 500,
      friends_used: 42,
      friends_limit: 1000,
      upgrade_available: true,
    });
  });

  it('returns null for non-objects, missing fields, or invalid numeric values', () => {
    assert.equal(parseFriendshipLimits(null), null);
    assert.equal(parseFriendshipLimits(undefined), null);
    assert.equal(parseFriendshipLimits('free'), null);
    assert.equal(parseFriendshipLimits([]), null);

    assert.equal(
      parseFriendshipLimits({
        tier: '',
        pending_outgoing_used: 0,
        pending_outgoing_limit: 100,
        friends_used: 0,
        friends_limit: null,
        upgrade_available: false,
      }),
      null,
    );

    assert.equal(
      parseFriendshipLimits({
        tier: 'free',
        pending_outgoing_used: '12',
        pending_outgoing_limit: 100,
        friends_used: 0,
        friends_limit: null,
        upgrade_available: false,
      }),
      null,
    );

    assert.equal(
      parseFriendshipLimits({
        tier: 'free',
        pending_outgoing_used: -1,
        pending_outgoing_limit: 100,
        friends_used: 0,
        friends_limit: null,
        upgrade_available: false,
      }),
      null,
    );

    assert.equal(
      parseFriendshipLimits({
        tier: 'free',
        pending_outgoing_used: 12,
        pending_outgoing_limit: Number.NaN,
        friends_used: 0,
        friends_limit: null,
        upgrade_available: false,
      }),
      null,
    );

    assert.equal(
      parseFriendshipLimits({
        tier: 'free',
        pending_outgoing_used: 12,
        pending_outgoing_limit: 100,
        friends_used: Number.POSITIVE_INFINITY,
        friends_limit: null,
        upgrade_available: false,
      }),
      null,
    );

    assert.equal(
      parseFriendshipLimits({
        tier: 'free',
        pending_outgoing_used: 12,
        pending_outgoing_limit: 100,
        friends_used: 5,
        friends_limit: -10,
        upgrade_available: false,
      }),
      null,
    );

    assert.equal(
      parseFriendshipLimits({
        tier: 'free',
        pending_outgoing_used: 12,
        pending_outgoing_limit: 100,
        friends_used: 5,
        friends_limit: null,
        upgrade_available: 'false',
      }),
      null,
    );
  });
});

describe('extractInvitationLimitError', () => {
  it('extracts structured 429 PENDING_INVITATION_LIMIT_REACHED detail', () => {
    const err = {
      isAxiosError: true,
      response: {
        status: 429,
        data: {
          detail: {
            message: 'You have reached the limit of 100 pending invitations.',
            code: 'PENDING_INVITATION_LIMIT_REACHED',
            resource: 'pending_outgoing',
            used: 100,
            limit: 100,
            upgrade_available: false,
          },
        },
      },
    };

    assert.deepEqual(extractInvitationLimitError(err), {
      code: 'PENDING_INVITATION_LIMIT_REACHED',
      used: 100,
      limit: 100,
      resource: 'pending_outgoing',
      upgradeAvailable: false,
      message: 'You have reached the limit of 100 pending invitations.',
    });
  });

  it('extracts structured 429 detail when message is omitted and upgrade_available is true', () => {
    const err = {
      response: {
        status: 429,
        data: {
          detail: {
            code: 'PENDING_INVITATION_LIMIT_REACHED',
            resource: 'pending_outgoing',
            used: 100,
            limit: 100,
            upgrade_available: true,
          },
        },
      },
    };

    assert.deepEqual(extractInvitationLimitError(err), {
      code: 'PENDING_INVITATION_LIMIT_REACHED',
      used: 100,
      limit: 100,
      resource: 'pending_outgoing',
      upgradeAvailable: true,
    });
  });

  it('returns null for non-429 responses', () => {
    const err = {
      response: {
        status: 400,
        data: {
          detail: {
            code: 'PENDING_INVITATION_LIMIT_REACHED',
            used: 100,
            limit: 100,
            resource: 'pending_outgoing',
            upgrade_available: false,
          },
        },
      },
    };

    assert.equal(extractInvitationLimitError(err), null);
  });

  it('returns null for 429 responses with string detail or unrelated code', () => {
    assert.equal(
      extractInvitationLimitError({
        response: {
          status: 429,
          data: {
            detail: 'Rate limit exceeded',
          },
        },
      }),
      null,
    );

    assert.equal(
      extractInvitationLimitError({
        response: {
          status: 429,
          data: {
            detail: {
              code: 'OTHER_RATE_LIMIT',
              message: 'Too fast',
            },
          },
        },
      }),
      null,
    );
  });

  it('returns null for non-Axios or empty errors', () => {
    assert.equal(extractInvitationLimitError(null), null);
    assert.equal(extractInvitationLimitError(undefined), null);
    assert.equal(extractInvitationLimitError(new Error('Network error')), null);
  });
});

describe('getQuotaProgressRatio', () => {
  it('computes clamped [0, 1] ratios and handles limit <= 0 safely', () => {
    assert.equal(getQuotaProgressRatio(0, 100), 0);
    assert.equal(getQuotaProgressRatio(12, 100), 0.12);
    assert.equal(getQuotaProgressRatio(80, 100), 0.8);
    assert.equal(getQuotaProgressRatio(100, 100), 1);
    assert.equal(getQuotaProgressRatio(150, 100), 1);
    assert.equal(getQuotaProgressRatio(-5, 100), 0);
    assert.equal(getQuotaProgressRatio(10, 0), 0);
    assert.equal(getQuotaProgressRatio(10, -20), 0);
    assert.equal(getQuotaProgressRatio(Number.NaN, 100), 0);
    assert.equal(getQuotaProgressRatio(10, Number.POSITIVE_INFINITY), 0);
  });
});

describe('getQuotaTone', () => {
  it('returns normal below 80%, warning from 80% to <100%, and danger at >=100%', () => {
    assert.equal(getQuotaTone(0, 100), 'normal');
    assert.equal(getQuotaTone(12, 100), 'normal');
    assert.equal(getQuotaTone(79, 100), 'normal');
    assert.equal(getQuotaTone(80, 100), 'warning');
    assert.equal(getQuotaTone(99, 100), 'warning');
    assert.equal(getQuotaTone(100, 100), 'danger');
    assert.equal(getQuotaTone(125, 100), 'danger');
    assert.equal(getQuotaTone(0, 0), 'normal');
    assert.equal(getQuotaTone(50, 0), 'normal');
  });
});
