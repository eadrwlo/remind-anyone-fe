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
const THREE_HOURS_MS = 3 * 60 * 60 * 1000;

function shouldSkipMetro(): boolean {
  return (
    process.env.E2E_RELEASE_APK === 'true' ||
    process.env.E2E_SKIP_METRO === 'true' ||
    process.env.SKIP_METRO === 'true'
  );
}

async function cleanupStale025Reminders(
  api: ReturnType<typeof createE2eApiClient>,
  token: string,
  creatorId: number,
): Promise<void> {
  const reminders = await api.listReminders(token);
  const stale = reminders.filter(
    (r) => r.creator_id === creatorId && r.title.startsWith('E2E-025-'),
  );
  await Promise.all(stale.map((r) => api.deleteReminder(token, r.id)));
}

describe('FEAT-025 Reminder InProgress status', { concurrency: 1 }, () => {
  const api = createE2eApiClient();
  let testUserToken = '';
  let senderToken = '';
  let testUserId = 0;
  let senderId = 0;
  let incomingReminder: E2eReminder | undefined;
  let outgoingReminder: E2eReminder | undefined;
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

    await Promise.all([
      cleanupStale025Reminders(api, testUserToken, testUserId),
      cleanupStale025Reminders(api, senderToken, senderId),
    ]);

    const now = Date.now();
    incomingReminder = await api.createReminder(senderToken, {
      title: `E2E-025-IN-${now}`,
      due_date: new Date(now + TWO_HOURS_MS).toISOString(),
      severity: 'High',
      recipient_id: testUserId,
    });

    const createdOutgoing = await api.createReminder(testUserToken, {
      title: `E2E-025-OUT-${now}`,
      due_date: new Date(now + THREE_HOURS_MS).toISOString(),
      severity: 'Medium',
      recipient_id: senderId,
    });
    outgoingReminder = await api.updateReminderStatus(
      senderToken,
      createdOutgoing.id,
      'InProgress',
    );
    assert.equal(
      outgoingReminder.status,
      'InProgress',
      `Expected outgoing reminder ${outgoingReminder.id} setup status to be InProgress`,
    );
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

  it('transitions incoming reminder to InProgress, renders InProgress badge on outgoing card, and completes incoming reminder', async () => {
    assert.ok(incomingReminder, 'Incoming reminder should be created in setup');
    assert.ok(outgoingReminder, 'Outgoing reminder should be created in setup');

    runMaestroFlow('e2e/flows/login-dev.yaml');
    runMaestroFlow('e2e/flows/verify-in-progress-status.yaml', {
      INCOMING_ID: String(incomingReminder.id),
      OUTGOING_ID: String(outgoingReminder.id),
    });

    const afterStartReminders = await api.listReminders(testUserToken);
    const startedIncoming = afterStartReminders.find(
      (r) => r.id === incomingReminder!.id,
    );
    const startedOutgoing = afterStartReminders.find(
      (r) => r.id === outgoingReminder!.id,
    );

    assert.ok(
      startedIncoming,
      `Expected incoming reminder ${incomingReminder.id} to exist in /reminders/`,
    );
    assert.equal(
      startedIncoming.status,
      'InProgress',
      `Expected incoming reminder ${incomingReminder.id} status to be InProgress`,
    );
    assert.ok(
      startedOutgoing,
      `Expected outgoing reminder ${outgoingReminder.id} to exist in /reminders/`,
    );
    assert.equal(
      startedOutgoing.status,
      'InProgress',
      `Expected outgoing reminder ${outgoingReminder.id} status to remain InProgress`,
    );

    runMaestroFlow('e2e/flows/complete-reminder.yaml', {
      REMINDER_ID: String(incomingReminder.id),
    });

    const afterCompleteReminders = await api.listReminders(testUserToken);
    const completedIncoming = afterCompleteReminders.find(
      (r) => r.id === incomingReminder!.id,
    );
    assert.ok(
      completedIncoming,
      `Expected incoming reminder ${incomingReminder.id} to exist in /reminders/ after completion`,
    );
    assert.equal(
      completedIncoming.status,
      'Completed',
      `Expected incoming reminder ${incomingReminder.id} status to be Completed`,
    );
  });
});
