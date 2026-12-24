import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { beforeEach, describe, it } from 'node:test';

const require = createRequire(import.meta.url);
const {
  REMINDERS_REFRESH_COALESCE_MS,
  emitRemindersRefresh,
  onRemindersRefresh,
  resetRemindersRefreshThrottleForTests,
  shouldRefreshRemindersForNotificationData,
} = require('../reminderEvents.ts') as typeof import('../reminderEvents');

describe('reminderEvents', () => {
  beforeEach(() => {
    resetRemindersRefreshThrottleForTests();
  });

  it('notifies subscribed listeners and stops notifying after unsubscribe', () => {
    let calls = 0;
    const unsubscribe = onRemindersRefresh(() => {
      calls += 1;
    });

    assert.equal(emitRemindersRefresh(1000), true);
    assert.equal(calls, 1);

    unsubscribe();

    assert.equal(emitRemindersRefresh(2000), true);
    assert.equal(calls, 1);
  });

  it('coalesces duplicate emissions within 300ms and emits again after 300ms', () => {
    let calls = 0;
    const unsubscribe = onRemindersRefresh(() => {
      calls += 1;
    });

    try {
      assert.equal(REMINDERS_REFRESH_COALESCE_MS, 300);
      assert.equal(emitRemindersRefresh(1000), true);
      assert.equal(emitRemindersRefresh(1100), false);
      assert.equal(emitRemindersRefresh(1299), false);
      assert.equal(calls, 1);

      assert.equal(emitRemindersRefresh(1300), true);
      assert.equal(calls, 2);
    } finally {
      unsubscribe();
    }
  });
});

describe('shouldRefreshRemindersForNotificationData', () => {
  it('returns false for local_reminder and push_announcement sources', () => {
    assert.equal(
      shouldRefreshRemindersForNotificationData({
        reminderId: 12,
        source: 'local_reminder',
      }),
      false,
    );
    assert.equal(
      shouldRefreshRemindersForNotificationData({
        reminderId: 12,
        source: 'push_announcement',
      }),
      false,
    );
  });

  it('returns true for remote reminder push types and undefined/empty payloads', () => {
    assert.equal(
      shouldRefreshRemindersForNotificationData({
        type: 'reminder_deleted',
        reminderId: 12,
      }),
      true,
    );
    assert.equal(
      shouldRefreshRemindersForNotificationData({
        type: 'reminder_created',
        reminderId: 12,
      }),
      true,
    );
    assert.equal(
      shouldRefreshRemindersForNotificationData({
        type: 'reminder_updated',
        reminderId: 12,
        status: 'Completed',
      }),
      true,
    );
    assert.equal(shouldRefreshRemindersForNotificationData(undefined), true);
    assert.equal(shouldRefreshRemindersForNotificationData({}), true);
  });
});
