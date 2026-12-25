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

async function cleanupStale016Reminders(
  api: ReturnType<typeof createE2eApiClient>,
  token: string,
  creatorId: number,
): Promise<void> {
  const reminders = await api.listReminders(token);
  const stale = reminders.filter(
    (r) => r.creator_id === creatorId && r.title.startsWith('E2E-016-'),
  );
  await Promise.all(stale.map((r) => api.deleteReminder(token, r.id)));
}

describe('FEAT-016 & FEAT-017 Reminder UX (Done accordion) and Re-remind', { concurrency: 1 }, () => {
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

    await api.ensureFriendship(senderToken, testUser.username);
    await api.ensureFriendship(testUserToken, sender.username);

    await Promise.all([
      cleanupStale016Reminders(api, testUserToken, testUserId),
      cleanupStale016Reminders(api, senderToken, senderId),
    ]);

    const now = Date.now();
    const dueDateIso = new Date(now + TWO_HOURS_MS).toISOString();

    incomingReminder = await api.createReminder(senderToken, {
      title: `E2E-016-IN-${now}`,
      due_date: dueDateIso,
      severity: 'Low',
      recipient_id: testUserId,
    });

    outgoingReminder = await api.createReminder(testUserToken, {
      title: `E2E-016-OUT-${now}`,
      due_date: dueDateIso,
      severity: 'High',
      recipient_id: senderId,
    });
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

  it('completes incoming reminder into Done accordion and triggers outgoing re-remind cooldown', async () => {
    assert.ok(incomingReminder, 'Incoming reminder should be created in setup');
    assert.ok(outgoingReminder, 'Outgoing reminder should be created in setup');

    runMaestroFlow('e2e/flows/login-dev.yaml');
    runMaestroFlow('e2e/flows/verify-ux-and-reremind.yaml', {
      INCOMING_ID: String(incomingReminder.id),
      OUTGOING_ID: String(outgoingReminder.id),
      INCOMING_TITLE: incomingReminder.title,
      OUTGOING_TITLE: outgoingReminder.title,
    });

    const reminders = await api.listReminders(testUserToken);
    const updatedIncoming = reminders.find(
      (r) => r.id === incomingReminder!.id,
    );
    const updatedOutgoing = reminders.find(
      (r) => r.id === outgoingReminder!.id,
    );

    assert.ok(
      updatedIncoming,
      `Expected incoming reminder ${incomingReminder.id} to exist in /reminders/`,
    );
    assert.equal(
      updatedIncoming.status,
      'Completed',
      `Expected incoming reminder ${incomingReminder.id} status to be Completed`,
    );

    assert.ok(
      updatedOutgoing,
      `Expected outgoing reminder ${outgoingReminder.id} to exist in /reminders/`,
    );
    assert.ok(
      typeof updatedOutgoing.last_reminded_at === 'string' &&
        updatedOutgoing.last_reminded_at.length > 0 &&
        !Number.isNaN(Date.parse(updatedOutgoing.last_reminded_at)),
      `Expected outgoing reminder ${outgoingReminder.id} to have a non-null ISO last_reminded_at timestamp, got ${String(updatedOutgoing.last_reminded_at)}`,
    );
  });
});
