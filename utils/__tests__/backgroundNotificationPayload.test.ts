import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { describe, it } from 'node:test';

const require = createRequire(import.meta.url);
const {
  PUSH_ANNOUNCEMENT_SOURCE,
  parseBackgroundNotificationPayload,
  shouldPresentForegroundNotification,
} = require('../backgroundNotificationPayload.ts') as typeof import('../backgroundNotificationPayload');

describe('parseBackgroundNotificationPayload', () => {
  it('parses reminder_created payload delivered via Android dataString JSON', () => {
    const payload = {
      notification: null,
      data: {
        dataString: JSON.stringify({
          type: 'reminder_created',
          reminderId: 123,
          title: 'Take medication',
          description: 'With dinner',
          due_date: '2026-12-20T18:00:00Z',
          severity: 'Medium',
          creator_id: 7,
          recipient_id: 42,
          creatorUsername: 'alice',
        }),
      },
    };

    const result = parseBackgroundNotificationPayload(payload);
    assert.deepEqual(result, {
      kind: 'upsert',
      announce: true,
      announceKind: 'created',
      creatorUsername: 'alice',
      reminder: {
        id: 123,
        title: 'Take medication',
        description: 'With dinner',
        due_date: '2026-12-20T18:00:00Z',
        severity: 'Medium',
        status: 'Created',
        creator_id: 7,
        recipient_id: 42,
      },
    });
  });

  it('parses reminder_created payload delivered via direct data object and omitted type', () => {
    const payload = {
      notification: null,
      data: {
        reminderId: 45,
        title: 'Call dentist',
        due_date: '2026-12-25T09:00:00Z',
        severity: 'High',
      },
    };

    const result = parseBackgroundNotificationPayload(payload);
    assert.deepEqual(result, {
      kind: 'upsert',
      announce: true,
      announceKind: 'created',
      reminder: {
        id: 45,
        title: 'Call dentist',
        due_date: '2026-12-25T09:00:00Z',
        severity: 'High',
        status: 'Created',
        creator_id: 0,
        recipient_id: 0,
      },
    });
  });

  it('parses reminder_updated for both Created and Completed statuses with announce=false', () => {
    const updatedCreated = parseBackgroundNotificationPayload({
      notification: null,
      data: {
        dataString: JSON.stringify({
          type: 'reminder_updated',
          reminderId: 123,
          title: 'Take medication',
          description: 'Updated note',
          due_date: '2026-12-20T19:00:00Z',
          severity: 'High',
          status: 'Created',
          creator_id: 7,
          recipient_id: 42,
        }),
      },
    });

    assert.deepEqual(updatedCreated, {
      kind: 'upsert',
      announce: false,
      reminder: {
        id: 123,
        title: 'Take medication',
        description: 'Updated note',
        due_date: '2026-12-20T19:00:00Z',
        severity: 'High',
        status: 'Created',
        creator_id: 7,
        recipient_id: 42,
      },
    });

    const updatedCompleted = parseBackgroundNotificationPayload({
      notification: null,
      data: {
        type: 'reminder_updated',
        reminderId: 123,
        title: 'Take medication',
        due_date: '2026-12-20T19:00:00Z',
        severity: 'Low',
        status: 'Completed',
        creator_id: 7,
        recipient_id: 42,
      },
    });

    assert.deepEqual(updatedCompleted, {
      kind: 'upsert',
      announce: false,
      reminder: {
        id: 123,
        title: 'Take medication',
        due_date: '2026-12-20T19:00:00Z',
        severity: 'Low',
        status: 'Completed',
        creator_id: 7,
        recipient_id: 42,
      },
    });
  });

  it('preserves InProgress status on reminder_updated with announce=false', () => {
    const updatedInProgress = parseBackgroundNotificationPayload({
      notification: null,
      data: {
        dataString: JSON.stringify({
          type: 'reminder_updated',
          reminderId: 124,
          title: 'Take medication',
          due_date: '2026-12-20T19:00:00Z',
          severity: 'Medium',
          status: 'InProgress',
          creator_id: 7,
          recipient_id: 42,
        }),
      },
    });

    assert.deepEqual(updatedInProgress, {
      kind: 'upsert',
      announce: false,
      reminder: {
        id: 124,
        title: 'Take medication',
        due_date: '2026-12-20T19:00:00Z',
        severity: 'Medium',
        status: 'InProgress',
        creator_id: 7,
        recipient_id: 42,
      },
    });
  });

  it('returns refresh_only for reminder_in_progress and reminder_completed payloads', () => {
    assert.deepEqual(
      parseBackgroundNotificationPayload({
        notification: null,
        data: {
          dataString: JSON.stringify({
            type: 'reminder_in_progress',
            reminderId: 201,
            title: 'Take medication',
            due_date: '2026-12-20T19:00:00Z',
            severity: 'High',
            status: 'InProgress',
            creator_id: 7,
            recipient_id: 42,
            hasDisplayNotification: true,
          }),
        },
      }),
      { kind: 'refresh_only' },
    );

    assert.deepEqual(
      parseBackgroundNotificationPayload({
        notification: null,
        data: {
          type: 'reminder_completed',
          reminderId: 202,
          title: 'Take medication',
          due_date: '2026-12-20T19:00:00Z',
          severity: 'Low',
          status: 'Completed',
          creator_id: 7,
          recipient_id: 42,
          hasDisplayNotification: true,
        },
      }),
      { kind: 'refresh_only' },
    );
  });

  it('parses reminder_nudged payload with announce=true, announceKind=nudge, and creatorUsername', () => {
    const viaDataString = parseBackgroundNotificationPayload({
      notification: null,
      data: {
        dataString: JSON.stringify({
          type: 'reminder_nudged',
          reminderId: 321,
          title: 'Take medication',
          description: 'Please confirm',
          due_date: '2026-12-20T18:00:00Z',
          severity: 'High',
          status: 'Created',
          creator_id: 7,
          recipient_id: 42,
          creatorUsername: 'alice',
        }),
      },
    });

    assert.deepEqual(viaDataString, {
      kind: 'upsert',
      announce: true,
      announceKind: 'nudge',
      creatorUsername: 'alice',
      reminder: {
        id: 321,
        title: 'Take medication',
        description: 'Please confirm',
        due_date: '2026-12-20T18:00:00Z',
        severity: 'High',
        status: 'Created',
        creator_id: 7,
        recipient_id: 42,
      },
    });

    const viaDirectData = parseBackgroundNotificationPayload({
      notification: null,
      data: {
        type: 'reminder_nudged',
        reminderId: 654,
        title: 'Call dentist',
        due_date: '2026-12-25T09:00:00Z',
        severity: 'Medium',
        creator_id: 8,
        recipient_id: 42,
        creatorUsername: 'bob',
      },
    });

    assert.deepEqual(viaDirectData, {
      kind: 'upsert',
      announce: true,
      announceKind: 'nudge',
      creatorUsername: 'bob',
      reminder: {
        id: 654,
        title: 'Call dentist',
        due_date: '2026-12-25T09:00:00Z',
        severity: 'Medium',
        status: 'Created',
        creator_id: 8,
        recipient_id: 42,
      },
    });
  });

  it('sets announce=false for hybrid pushes with hasDisplayNotification=true while keeping announce=true when absent', () => {
    const hybridCreated = parseBackgroundNotificationPayload({
      notification: null,
      data: {
        dataString: JSON.stringify({
          type: 'reminder_created',
          reminderId: 777,
          title: 'Take medication',
          due_date: '2026-12-20T18:00:00Z',
          severity: 'High',
          status: 'Created',
          creator_id: 7,
          recipient_id: 42,
          creatorUsername: 'alice',
          hasDisplayNotification: true,
        }),
      },
    });

    assert.deepEqual(hybridCreated, {
      kind: 'upsert',
      announce: false,
      announceKind: 'created',
      creatorUsername: 'alice',
      reminder: {
        id: 777,
        title: 'Take medication',
        due_date: '2026-12-20T18:00:00Z',
        severity: 'High',
        status: 'Created',
        creator_id: 7,
        recipient_id: 42,
      },
    });

    const hybridNudged = parseBackgroundNotificationPayload({
      notification: null,
      data: {
        type: 'reminder_nudged',
        reminderId: 778,
        title: 'Call dentist',
        due_date: '2026-12-25T09:00:00Z',
        severity: 'Medium',
        creator_id: 8,
        recipient_id: 42,
        creatorUsername: 'bob',
        hasDisplayNotification: true,
      },
    });

    assert.deepEqual(hybridNudged, {
      kind: 'upsert',
      announce: false,
      announceKind: 'nudge',
      creatorUsername: 'bob',
      reminder: {
        id: 778,
        title: 'Call dentist',
        due_date: '2026-12-25T09:00:00Z',
        severity: 'Medium',
        status: 'Created',
        creator_id: 8,
        recipient_id: 42,
      },
    });

    const dataOnlyCreated = parseBackgroundNotificationPayload({
      notification: null,
      data: {
        type: 'reminder_created',
        reminderId: 779,
        title: 'Data only',
        due_date: '2026-12-25T09:00:00Z',
        severity: 'Low',
      },
    });

    assert.equal(dataOnlyCreated.kind, 'upsert');
    if (dataOnlyCreated.kind === 'upsert') {
      assert.equal(dataOnlyCreated.announce, true);
    }
  });

  it('parses reminder_deleted payloads', () => {
    const viaDataString = parseBackgroundNotificationPayload({
      notification: null,
      data: {
        dataString: JSON.stringify({
          type: 'reminder_deleted',
          reminderId: 99,
        }),
      },
    });
    assert.deepEqual(viaDataString, { kind: 'delete', reminderId: 99 });

    const viaDirectData = parseBackgroundNotificationPayload({
      notification: null,
      data: {
        type: 'reminder_deleted',
        reminderId: 100,
      },
    });
    assert.deepEqual(viaDirectData, { kind: 'delete', reminderId: 100 });
  });

  it('ignores null/undefined payloads, tap responses, and loop-guard sources', () => {
    assert.deepEqual(parseBackgroundNotificationPayload(null), {
      kind: 'ignore',
      reason: 'empty_payload',
    });
    assert.deepEqual(parseBackgroundNotificationPayload(undefined), {
      kind: 'ignore',
      reason: 'empty_payload',
    });

    assert.deepEqual(
      parseBackgroundNotificationPayload({
        actionIdentifier: 'expo.modules.notifications.actions.DEFAULT',
        notification: {
          request: {
            content: {
              data: { reminderId: 123 },
            },
          },
        },
      }),
      { kind: 'ignore', reason: 'notification_response' },
    );

    assert.deepEqual(
      parseBackgroundNotificationPayload({
        notification: null,
        data: {
          dataString: JSON.stringify({
            reminderId: 123,
            source: 'local_reminder',
          }),
        },
      }),
      { kind: 'ignore', reason: 'loop_guard' },
    );

    assert.deepEqual(
      parseBackgroundNotificationPayload({
        notification: {
          request: {
            content: {
              data: {
                reminderId: 123,
                source: PUSH_ANNOUNCEMENT_SOURCE,
              },
            },
          },
        },
      }),
      { kind: 'ignore', reason: 'loop_guard' },
    );
  });

  it('falls back to sync_fallback for invalid JSON dataString and legacy { reminderId } payloads', () => {
    assert.deepEqual(
      parseBackgroundNotificationPayload({
        notification: null,
        data: {
          dataString: '{not valid json',
        },
      }),
      { kind: 'sync_fallback' },
    );

    assert.deepEqual(
      parseBackgroundNotificationPayload({
        notification: null,
        data: {
          reminderId: 123,
        },
      }),
      { kind: 'sync_fallback' },
    );

    assert.deepEqual(
      parseBackgroundNotificationPayload({
        notification: {
          request: {
            content: {
              data: {
                reminderId: 123,
              },
            },
          },
        },
      }),
      { kind: 'sync_fallback' },
    );
  });
});

describe('EN and PL background announcement i18n parity', () => {
  it('defines matching newReminderTitle and newReminderTitleFallback keys in en.json and pl.json', () => {
    const rootDir = path.resolve(import.meta.dirname, '..', '..');
    const enJson = JSON.parse(fs.readFileSync(path.join(rootDir, 'i18n', 'en.json'), 'utf8')) as {
      notifications?: Record<string, unknown>;
    };
    const plJson = JSON.parse(fs.readFileSync(path.join(rootDir, 'i18n', 'pl.json'), 'utf8')) as {
      notifications?: Record<string, unknown>;
    };

    assert.ok(enJson.notifications);
    assert.ok(plJson.notifications);

    assert.equal(enJson.notifications.newReminderTitle, 'New Reminder from {{username}}');
    assert.equal(enJson.notifications.newReminderTitleFallback, 'New Reminder');
    assert.equal(plJson.notifications.newReminderTitle, 'Nowe przypomnienie od {{username}}');
    assert.equal(plJson.notifications.newReminderTitleFallback, 'Nowe przypomnienie');
  });
});

describe('shouldPresentForegroundNotification', () => {
  it('presents only local_reminder payloads and suppresses remote/announcement/empty payloads', () => {
    assert.equal(shouldPresentForegroundNotification({ source: 'local_reminder' }), true);

    assert.equal(shouldPresentForegroundNotification(undefined), false);
    assert.equal(shouldPresentForegroundNotification({}), false);
    assert.equal(shouldPresentForegroundNotification({ source: 'push_announcement' }), false);
    assert.equal(shouldPresentForegroundNotification({ type: 'reminder_created' }), false);
    assert.equal(shouldPresentForegroundNotification({ type: 'reminder_in_progress' }), false);
    assert.equal(shouldPresentForegroundNotification({ type: 'reminder_completed' }), false);
  });
});
