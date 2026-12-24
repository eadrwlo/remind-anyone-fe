import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import {
  assertMetroReachable,
  ensureEmulatorReady,
  pmClear,
  pmGrant,
  reversePort,
  type EmulatorHandle,
} from '../helpers/adb.ts';
import { createE2eApiClient } from '../helpers/api.ts';
import { assertMaestroInstalled, runMaestroFlow } from '../helpers/maestro.ts';

const POST_NOTIFICATIONS = 'android.permission.POST_NOTIFICATIONS';

function shouldSkipMetro(): boolean {
  return (
    process.env.E2E_RELEASE_APK === 'true' ||
    process.env.E2E_SKIP_METRO === 'true' ||
    process.env.SKIP_METRO === 'true'
  );
}

describe('FEAT-014 Outgoing reminder auto-refresh on return', { concurrency: 1 }, () => {
  const api = createE2eApiClient();
  let testUserToken = '';
  let senderToken = '';
  let testUserId = 0;
  let senderId = 0;
  let senderUsername = 'test_sender';
  let reminderTitle = '';
  let createdReminderId: number | undefined;
  let emulatorHandle: EmulatorHandle | undefined;

  const onTerminationSignal = (signal: NodeJS.Signals): void => {
    void (emulatorHandle?.stop() ?? Promise.resolve()).finally(() => {
      process.exit(signal === 'SIGINT' ? 130 : 143);
    });
  };

  before(async () => {
    assertMaestroInstalled();
    const skipMetro = shouldSkipMetro();
    if (!skipMetro) {
      await assertMetroReachable(8081);
    }

    emulatorHandle = await ensureEmulatorReady();
    process.once('SIGINT', onTerminationSignal);
    process.once('SIGTERM', onTerminationSignal);

    if (!skipMetro) {
      reversePort(8081);
    }
    pmClear();
    pmGrant(POST_NOTIFICATIONS);

    testUserToken = await api.loginTestUser();
    senderToken = await api.loginSender();
    const testUser = await api.getMe(testUserToken);
    const sender = await api.getMe(senderToken);
    testUserId = testUser.id;
    senderId = sender.id;
    senderUsername = sender.username;

    await api.ensureFriendship(senderToken, testUser.username);
    await api.ensureFriendship(testUserToken, senderUsername);

    const existingReminders = await api.listReminders(testUserToken);
    const staleReminders = existingReminders.filter(
      (r) => r.creator_id === testUserId && r.title.startsWith('E2E-014-'),
    );
    await Promise.all(
      staleReminders.map((r) => api.deleteReminder(testUserToken, r.id)),
    );
  });

  after(async () => {
    process.off('SIGINT', onTerminationSignal);
    process.off('SIGTERM', onTerminationSignal);
    try {
      if (testUserToken) {
        if (createdReminderId !== undefined) {
          await api.deleteReminder(testUserToken, createdReminderId);
        } else if (reminderTitle) {
          const reminders = await api.listReminders(testUserToken);
          const matching = reminders.filter(
            (r) => r.creator_id === testUserId && r.title === reminderTitle,
          );
          await Promise.all(
            matching.map((r) => api.deleteReminder(testUserToken, r.id)),
          );
        }
      }
    } finally {
      await emulatorHandle?.stop();
    }
  });

  it('REQ-014-02: newly created reminder appears immediately in Outgoing without pull-to-refresh', async () => {
    reminderTitle = `E2E-014-${Date.now()}`;

    runMaestroFlow('e2e/flows/login-dev.yaml');
    runMaestroFlow('e2e/flows/create-reminder-and-check-outgoing.yaml', {
      REMINDER_TITLE: reminderTitle,
      FRIEND_USERNAME: senderUsername,
    });

    const reminders = await api.listReminders(testUserToken);
    const created = reminders.find(
      (r) =>
        r.title === reminderTitle &&
        r.creator_id === testUserId &&
        r.recipient_id === senderId,
    );

    assert.ok(
      created,
      `Expected reminder "${reminderTitle}" (creator=${testUserId}, recipient=${senderId}) to exist in backend /reminders/ list`,
    );
    createdReminderId = created.id;
  });
});
