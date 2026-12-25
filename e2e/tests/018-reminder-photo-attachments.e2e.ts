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
import {
  createE2eApiClient,
  E2E_SAMPLE_JPEG_DATA_URI,
  type E2eReminder,
} from '../helpers/api.ts';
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

async function cleanupStale018Reminders(
  api: ReturnType<typeof createE2eApiClient>,
  token: string,
  creatorId: number,
): Promise<void> {
  const reminders = await api.listReminders(token);
  const stale = reminders.filter(
    (r) => r.creator_id === creatorId && r.title.startsWith('E2E-018-'),
  );
  await Promise.all(stale.map((r) => api.deleteReminder(token, r.id)));
}

describe('FEAT-018 Reminder photo attachments and done proof', { concurrency: 1 }, () => {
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

    await api.ensureFriendship(senderToken, testUser.username);
    await api.ensureFriendship(testUserToken, sender.username);

    await Promise.all([
      cleanupStale018Reminders(api, testUserToken, testUserId),
      cleanupStale018Reminders(api, senderToken, senderId),
    ]);
  });

  after(async () => {
    process.off('SIGINT', onTerminationSignal);
    process.off('SIGTERM', onTerminationSignal);
    try {
      if (senderToken) {
        await api.cleanupCreatedReminders(senderToken);
      }
      if (testUserToken) {
        await api.cleanupCreatedReminders(testUserToken);
      }
    } finally {
      await emulatorHandle?.stop();
    }
  });

  it('displays incoming attachment thumbnail, opens viewer, and displays completion proof thumbnail in Done section', async () => {
    runMaestroFlow('e2e/flows/login-dev.yaml');

    const now = Date.now();
    const dueDateIso = new Date(now + TWO_HOURS_MS).toISOString();
    let incomingReminder: E2eReminder | undefined;

    try {
      incomingReminder = await api.createReminder(senderToken, {
        title: `E2E-018-PHOTO-${now}`,
        due_date: dueDateIso,
        severity: 'Medium',
        recipient_id: testUserId,
        attachment_photo: E2E_SAMPLE_JPEG_DATA_URI,
      });

      assert.equal(
        incomingReminder.has_attachment_photo,
        true,
        `Expected created reminder ${incomingReminder.id} to report has_attachment_photo=true`,
      );

      runMaestroFlow('e2e/flows/verify-attachment-photo.yaml', {
        REMINDER_ID: String(incomingReminder.id),
      });

      const completed = await api.updateReminderStatus(
        testUserToken,
        incomingReminder.id,
        'Completed',
        E2E_SAMPLE_JPEG_DATA_URI,
      );
      assert.equal(
        completed.status,
        'Completed',
        `Expected updated reminder ${incomingReminder.id} status to be Completed`,
      );
      assert.equal(
        completed.has_completion_photo,
        true,
        `Expected completed reminder ${incomingReminder.id} to report has_completion_photo=true`,
      );

      runMaestroFlow('e2e/flows/verify-proof-photo.yaml', {
        REMINDER_ID: String(incomingReminder.id),
      });
    } finally {
      if (senderToken && incomingReminder) {
        await api.deleteReminder(senderToken, incomingReminder.id);
      }
    }
  });
});
