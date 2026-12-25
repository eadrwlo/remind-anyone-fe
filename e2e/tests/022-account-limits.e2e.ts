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
import { createE2eApiClient, type E2eReminder } from '../helpers/api.ts';
import { assertMaestroInstalled, runMaestroFlow } from '../helpers/maestro.ts';

const POST_NOTIFICATIONS = 'android.permission.POST_NOTIFICATIONS';
const TWO_HOURS_MS = 2 * 60 * 60 * 1000;

function shouldSkipMetro(): boolean {
  return (
    process.env.E2E_RELEASE_APK === 'true' ||
    process.env.E2E_SKIP_METRO === 'true' ||
    process.env.SKIP_METRO === 'true'
  );
}

async function cleanupStale022Reminders(
  api: ReturnType<typeof createE2eApiClient>,
  token: string,
  creatorId: number,
): Promise<void> {
  const reminders = await api.listReminders(token);
  const stale = reminders.filter(
    (r) => r.creator_id === creatorId && r.title.startsWith('E2E-022-'),
  );
  await Promise.all(stale.map((r) => api.deleteReminder(token, r.id)));
}

describe('FEAT-022 Profile account limits card', { concurrency: 1 }, () => {
  const api = createE2eApiClient();
  let testUserToken = '';
  let senderToken = '';
  let testUserId = 0;
  let senderId = 0;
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

    await api.ensureFriendship(senderToken, testUser.username, testUserToken);
    await api.ensureFriendship(testUserToken, sender.username, senderToken);
    await cleanupStale022Reminders(api, testUserToken, testUserId);
  });

  after(async () => {
    process.off('SIGINT', onTerminationSignal);
    process.off('SIGTERM', onTerminationSignal);
    try {
      if (testUserToken) {
        await api.cleanupCreatedReminders(testUserToken);
        if (testUserId) {
          await cleanupStale022Reminders(api, testUserToken, testUserId);
        }
      }
    } finally {
      await emulatorHandle?.stop();
    }
  });

  it('displays active reminders quota and refreshes on create, complete, and delete', async () => {
    runMaestroFlow('e2e/flows/login-dev.yaml');

    const baselineLimits = await api.getReminderLimits(testUserToken);
    assert.ok(
      baselineLimits.active_reminders_limit > 0,
      `Expected positive active_reminders_limit, got ${baselineLimits.active_reminders_limit}`,
    );
    assert.ok(
      baselineLimits.active_reminders_used <
        baselineLimits.active_reminders_limit,
      `Expected headroom below active reminder limit (${baselineLimits.active_reminders_used} / ${baselineLimits.active_reminders_limit})`,
    );

    const baselineUsed = baselineLimits.active_reminders_used;
    const limit = baselineLimits.active_reminders_limit;

    runMaestroFlow('e2e/flows/verify-account-limits.yaml', {
      EXPECTED_COUNT: `${baselineUsed} / ${limit}`,
    });

    const now = Date.now();
    const dueDateIso = new Date(now + TWO_HOURS_MS).toISOString();
    let reminderForCompletion: E2eReminder | undefined;
    let reminderForDeletion: E2eReminder | undefined;

    try {
      reminderForCompletion = await api.createReminder(testUserToken, {
        title: `E2E-022-COMPLETE-${now}`,
        due_date: dueDateIso,
        severity: 'Medium',
        recipient_id: senderId,
      });
      assert.equal(reminderForCompletion.status, 'Created');

      const afterCreate1 = await api.getReminderLimits(testUserToken);
      assert.equal(
        afterCreate1.active_reminders_used,
        baselineUsed + 1,
        'Expected active_reminders_used to increment by 1 after creating reminder',
      );
      assert.equal(afterCreate1.active_reminders_limit, limit);

      runMaestroFlow('e2e/flows/verify-account-limits.yaml', {
        EXPECTED_COUNT: `${baselineUsed + 1} / ${limit}`,
      });

      const completed = await api.updateReminderStatus(
        senderToken,
        reminderForCompletion.id,
        'Completed',
      );
      assert.equal(completed.status, 'Completed');

      const afterComplete = await api.getReminderLimits(testUserToken);
      assert.equal(
        afterComplete.active_reminders_used,
        baselineUsed,
        'Expected active_reminders_used to decrement back to baseline after completion',
      );

      runMaestroFlow('e2e/flows/verify-account-limits.yaml', {
        EXPECTED_COUNT: `${baselineUsed} / ${limit}`,
      });

      reminderForDeletion = await api.createReminder(testUserToken, {
        title: `E2E-022-DELETE-${now}`,
        due_date: dueDateIso,
        severity: 'Low',
        recipient_id: senderId,
      });
      assert.equal(reminderForDeletion.status, 'Created');

      const afterCreate2 = await api.getReminderLimits(testUserToken);
      assert.equal(
        afterCreate2.active_reminders_used,
        baselineUsed + 1,
        'Expected active_reminders_used to increment by 1 after creating second reminder',
      );

      runMaestroFlow('e2e/flows/verify-account-limits.yaml', {
        EXPECTED_COUNT: `${baselineUsed + 1} / ${limit}`,
      });

      await api.deleteReminder(testUserToken, reminderForDeletion.id);
      reminderForDeletion = undefined;

      const afterDelete = await api.getReminderLimits(testUserToken);
      assert.equal(
        afterDelete.active_reminders_used,
        baselineUsed,
        'Expected active_reminders_used to decrement back to baseline after deletion',
      );

      runMaestroFlow('e2e/flows/verify-account-limits.yaml', {
        EXPECTED_COUNT: `${baselineUsed} / ${limit}`,
      });
    } finally {
      if (reminderForCompletion) {
        await api.deleteReminder(testUserToken, reminderForCompletion.id);
      }
      if (reminderForDeletion) {
        await api.deleteReminder(testUserToken, reminderForDeletion.id);
      }
    }
  });
});
