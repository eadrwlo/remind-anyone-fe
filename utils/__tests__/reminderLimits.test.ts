import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { describe, it } from 'node:test';

const require = createRequire(import.meta.url);
const {
  parseReminderLimits,
  extractReminderLimitError,
  extractFriendLimitError,
  getQuotaProgressRatio,
  getQuotaTone,
} = require('../reminderLimits.ts') as typeof import('../reminderLimits');

describe('parseReminderLimits', () => {
  it('parses a valid payload with all three limits', () => {
    const parsed = parseReminderLimits({
      tier: 'free',
      active_reminders_used: 4,
      active_reminders_limit: 10,
      total_reminders_created: 28,
      reminder_quota_used: 32,
      reminder_quota_limit: 100,
      friends_used: 3,
      friends_limit: 10,
      upgrade_available: false,
    });

    assert.deepEqual(parsed, {
      tier: 'free',
      active_reminders_used: 4,
      active_reminders_limit: 10,
      total_reminders_created: 28,
      reminder_quota_used: 32,
      reminder_quota_limit: 100,
      friends_used: 3,
      friends_limit: 10,
      upgrade_available: false,
    });
  });

  it('parses a legacy payload with omitted quota/friends/upgrade_available defaults and trims tier', () => {
    const parsed = parseReminderLimits({
      tier: ' pro ',
      active_reminders_used: 0,
      active_reminders_limit: 500,
      total_reminders_created: 42,
    });

    assert.deepEqual(parsed, {
      tier: 'pro',
      active_reminders_used: 0,
      active_reminders_limit: 500,
      total_reminders_created: 42,
      reminder_quota_used: 42,
      reminder_quota_limit: 100,
      friends_used: 0,
      friends_limit: 10,
      upgrade_available: false,
    });
  });

  it('parses a valid payload with upgrade_available=true', () => {
    const parsed = parseReminderLimits({
      tier: 'free',
      active_reminders_used: 10,
      active_reminders_limit: 10,
      total_reminders_created: 100,
      reminder_quota_used: 100,
      reminder_quota_limit: 100,
      friends_used: 10,
      friends_limit: 10,
      upgrade_available: true,
    });

    assert.deepEqual(parsed, {
      tier: 'free',
      active_reminders_used: 10,
      active_reminders_limit: 10,
      total_reminders_created: 100,
      reminder_quota_used: 100,
      reminder_quota_limit: 100,
      friends_used: 10,
      friends_limit: 10,
      upgrade_available: true,
    });
  });

  it('returns null for non-objects, missing fields, or invalid numeric/boolean values', () => {
    assert.equal(parseReminderLimits(null), null);
    assert.equal(parseReminderLimits(undefined), null);
    assert.equal(parseReminderLimits('free'), null);
    assert.equal(parseReminderLimits([]), null);

    assert.equal(
      parseReminderLimits({
        tier: '   ',
        active_reminders_used: 0,
        active_reminders_limit: 10,
        total_reminders_created: 0,
        upgrade_available: false,
      }),
      null,
    );

    assert.equal(
      parseReminderLimits({
        tier: 'free',
        active_reminders_used: '12',
        active_reminders_limit: 10,
        total_reminders_created: 0,
        upgrade_available: false,
      }),
      null,
    );

    assert.equal(
      parseReminderLimits({
        tier: 'free',
        active_reminders_used: -1,
        active_reminders_limit: 10,
        total_reminders_created: 0,
        upgrade_available: false,
      }),
      null,
    );

    assert.equal(
      parseReminderLimits({
        tier: 'free',
        active_reminders_used: 2,
        active_reminders_limit: Number.NaN,
        total_reminders_created: 0,
        upgrade_available: false,
      }),
      null,
    );

    assert.equal(
      parseReminderLimits({
        tier: 'free',
        active_reminders_used: 2,
        active_reminders_limit: 10,
        total_reminders_created: Number.POSITIVE_INFINITY,
        upgrade_available: false,
      }),
      null,
    );

    assert.equal(
      parseReminderLimits({
        tier: 'free',
        active_reminders_used: 2,
        active_reminders_limit: 10,
        total_reminders_created: -5,
        upgrade_available: false,
      }),
      null,
    );

    assert.equal(
      parseReminderLimits({
        tier: 'free',
        active_reminders_used: 2,
        active_reminders_limit: 10,
        total_reminders_created: 5,
        reminder_quota_used: -1,
      }),
      null,
    );

    assert.equal(
      parseReminderLimits({
        tier: 'free',
        active_reminders_used: 2,
        active_reminders_limit: 10,
        total_reminders_created: 5,
        friends_limit: '10',
      }),
      null,
    );

    assert.equal(
      parseReminderLimits({
        tier: 'free',
        active_reminders_used: 2,
        active_reminders_limit: 10,
        total_reminders_created: 20,
        upgrade_available: 'false',
      }),
      null,
    );
  });
});

describe('extractReminderLimitError', () => {
  it('extracts structured 429 ACTIVE_REMINDER_LIMIT_REACHED detail', () => {
    const err = {
      isAxiosError: true,
      response: {
        status: 429,
        data: {
          detail: {
            message: 'You have reached the limit of 10 active reminders.',
            code: 'ACTIVE_REMINDER_LIMIT_REACHED',
            resource: 'active_reminders',
            used: 10,
            limit: 10,
            upgrade_available: false,
          },
        },
      },
    };

    assert.deepEqual(extractReminderLimitError(err), {
      code: 'ACTIVE_REMINDER_LIMIT_REACHED',
      resource: 'active_reminders',
      used: 10,
      limit: 10,
      message: 'You have reached the limit of 10 active reminders.',
      upgrade_available: false,
    });
  });

  it('extracts structured 429 REMINDER_QUOTA_REACHED detail', () => {
    const err = {
      response: {
        status: 429,
        data: {
          detail: {
            message: 'You have reached your quota of 100 reminders.',
            code: 'REMINDER_QUOTA_REACHED',
            resource: 'reminder_quota',
            used: 100,
            limit: 100,
            upgrade_available: false,
          },
        },
      },
    };

    assert.deepEqual(extractReminderLimitError(err), {
      code: 'REMINDER_QUOTA_REACHED',
      resource: 'reminder_quota',
      used: 100,
      limit: 100,
      message: 'You have reached your quota of 100 reminders.',
      upgrade_available: false,
    });
  });

  it('uses safe defaults when optional fields are omitted and upgrade_available is true', () => {
    const err = {
      response: {
        status: 429,
        data: {
          detail: {
            code: 'ACTIVE_REMINDER_LIMIT_REACHED',
            used: 10,
            limit: 10,
            upgrade_available: true,
          },
        },
      },
    };

    assert.deepEqual(extractReminderLimitError(err), {
      code: 'ACTIVE_REMINDER_LIMIT_REACHED',
      resource: 'active_reminders',
      used: 10,
      limit: 10,
      message: '',
      upgrade_available: true,
    });
  });

  it('returns null for non-429 responses', () => {
    const err = {
      response: {
        status: 400,
        data: {
          detail: {
            code: 'ACTIVE_REMINDER_LIMIT_REACHED',
            used: 10,
            limit: 10,
            resource: 'active_reminders',
            upgrade_available: false,
          },
        },
      },
    };

    assert.equal(extractReminderLimitError(err), null);
  });

  it('returns null for 429 responses with string detail or unrelated code', () => {
    assert.equal(
      extractReminderLimitError({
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
      extractReminderLimitError({
        response: {
          status: 429,
          data: {
            detail: {
              code: 'FRIENDS_LIMIT_REACHED',
              message: 'Too many friends',
            },
          },
        },
      }),
      null,
    );
  });

  it('returns null for non-Axios or empty errors', () => {
    assert.equal(extractReminderLimitError(null), null);
    assert.equal(extractReminderLimitError(undefined), null);
    assert.equal(extractReminderLimitError(new Error('Network error')), null);
  });
});

describe('extractFriendLimitError', () => {
  it('extracts structured 429 FRIENDS_LIMIT_REACHED detail', () => {
    const err = {
      response: {
        status: 429,
        data: {
          detail: {
            message: 'You have reached the limit of 10 friends.',
            code: 'FRIENDS_LIMIT_REACHED',
            resource: 'friends',
            used: 10,
            limit: 10,
            upgrade_available: false,
          },
        },
      },
    };

    assert.deepEqual(extractFriendLimitError(err), {
      code: 'FRIENDS_LIMIT_REACHED',
      resource: 'friends',
      used: 10,
      limit: 10,
      message: 'You have reached the limit of 10 friends.',
      upgrade_available: false,
    });
  });

  it('returns null for reminder limit codes', () => {
    assert.equal(
      extractFriendLimitError({
        response: {
          status: 429,
          data: {
            detail: {
              code: 'ACTIVE_REMINDER_LIMIT_REACHED',
              used: 10,
              limit: 10,
            },
          },
        },
      }),
      null,
    );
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
