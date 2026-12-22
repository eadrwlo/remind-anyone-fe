import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import {
  assertMetroReachable,
  clearLogcat,
  clearScheduledStore,
  ensureEmulatorReady,
  getAlarmsDump,
  getLogcat,
  getNotificationChannelsDump,
  getScheduledStoreXml,
  isAppInForeground,
  isEmulatorReady,
  launchApp,
  pmClear,
  pmGrant,
  pmRevoke,
  reversePort,
  sendAppToBackground,
  type EmulatorHandle,
} from '../helpers/adb.ts';
import { createE2eApiClient } from '../helpers/api.ts';
import {
  assertChannelConfig,
  parseScheduledReminderEntries,
  pollForPostedNotification,
} from '../helpers/assertions.ts';
import { assertMaestroInstalled, runMaestroFlow } from '../helpers/maestro.ts';

const POST_NOTIFICATIONS = 'android.permission.POST_NOTIFICATIONS';

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function findEntry(id: number, slotKey?: string) {
  return parseScheduledReminderEntries(getScheduledStoreXml()).find((entry) =>
    entry.data.reminderId === id &&
    (slotKey === undefined || entry.identifier === `reminder-${id}-${slotKey}`)
  );
}

function assertTriggerApprox(
  actual: number,
  expected: number,
  message: string,
): void {
  assert.ok(
    Math.abs(actual - expected) <= 2000,
    `${message}: expected ${expected} ±2000ms, got ${actual}`,
  );
}

async function waitForStore(
  predicate: () => boolean,
  timeoutMs = 60000,
  intervalMs = 1000,
): Promise<void> {
  const startedAt = Date.now();
  while (!predicate()) {
    if (Date.now() - startedAt >= timeoutMs) {
      throw new Error(`Timed out after ${timeoutMs}ms waiting for Android notification store state`);
    }
    await sleep(intervalMs);
  }
}

describe('FEAT-006 Android local notifications', { concurrency: 1 }, () => {
  const api = createE2eApiClient();
  let senderToken = '';
  let testUserToken = '';
  let testUserId = 0;
  let senderId = 0;
  let reminder48hId = 0;
  let reminder5hId = 0;
  let reminder90sId = 0;
  let emulatorHandle: EmulatorHandle | undefined;

  const onTerminationSignal = (signal: NodeJS.Signals): void => {
    void (emulatorHandle?.stop() ?? Promise.resolve()).finally(() => {
      process.exit(signal === 'SIGINT' ? 130 : 143);
    });
  };

  before(async () => {
    assertMaestroInstalled();
    await assertMetroReachable(8081);
    emulatorHandle = await ensureEmulatorReady();
    process.once('SIGINT', onTerminationSignal);
    process.once('SIGTERM', onTerminationSignal);
    reversePort(8081);
    pmClear();
    pmGrant(POST_NOTIFICATIONS);

    testUserToken = await api.loginTestUser();
    senderToken = await api.loginSender();
    const testUser = await api.getMe(testUserToken);
    const sender = await api.getMe(senderToken);
    testUserId = testUser.id;
    senderId = sender.id;

    await api.ensureFriendship(senderToken, testUser.username);
    await api.cleanupStaleE2eReminders(senderToken, senderId);
    await api.cleanupStaleE2eReminders(testUserToken, testUserId);
    runMaestroFlow('e2e/flows/login-dev.yaml');
  });

  after(async () => {
    process.off('SIGINT', onTerminationSignal);
    process.off('SIGTERM', onTerminationSignal);
    try {
      if (isEmulatorReady()) {
        pmGrant(POST_NOTIFICATIONS);
      }
      await api.cleanupCreatedReminders(senderToken);
      await api.cleanupCreatedReminders(testUserToken);
    } finally {
      await emulatorHandle?.stop();
    }
  });

  it('TC-02: notification channels', () => {
    const dump = getNotificationChannelsDump();
    assertChannelConfig(dump, 'reminders-level-1', {
      importance: 3,
      lightColor: -14783060,
    });
    assert.ok(dump.includes('default'), 'Notification channel "default" was not found');
  });

  it('TC-03: +48h Low reminder uses the 24h offset', async () => {
    const dueMs = Date.now() + 48 * 60 * 60 * 1000;
    const dueDate = new Date(dueMs).toISOString();
    const reminder = await api.createReminder(senderToken, {
      title: 'TC03 +48h Low',
      description: 'Check 24h offset',
      due_date: dueDate,
      severity: 'Low',
      recipient_id: testUserId,
    });
    reminder48hId = reminder.id;

    runMaestroFlow('e2e/flows/refresh-reminders.yaml');
    await sleep(3000);

    const entry = findEntry(reminder48hId);
    assert.ok(entry, `Missing scheduled entry reminder-${reminder48hId}`);
    assertTriggerApprox(
      entry.triggerMs,
      dueMs - 24 * 60 * 60 * 1000,
      'TC03 trigger',
    );
    assert.equal(entry.channelId, 'reminders-level-1');
    assert.equal(entry.data.source, 'local_reminder');
    assert.equal(entry.data.reminderId, reminder48hId);
    assert.equal(entry.data.severity, 'Low');
    assert.match(getAlarmsDump(), /remindanyone/i);
  });

  it('TC-04: +5h Medium reminder uses the 1h offset', async () => {
    const dueMs = Date.now() + 5 * 60 * 60 * 1000;
    const dueDate = new Date(dueMs).toISOString();
    const reminder = await api.createReminder(senderToken, {
      title: 'TC04 +5h Medium',
      description: 'Check 1h offset',
      due_date: dueDate,
      severity: 'Medium',
      recipient_id: testUserId,
    });
    reminder5hId = reminder.id;

    runMaestroFlow('e2e/flows/refresh-reminders.yaml');
    await sleep(3000);

    const entry = findEntry(reminder5hId, '1h');
    assert.ok(entry, `Missing scheduled entry reminder-${reminder5hId}`);
    assertTriggerApprox(
      entry.triggerMs,
      dueMs - 60 * 60 * 1000,
      'TC04 trigger',
    );
    assert.equal(entry.channelId, 'reminders-level-2');
    assert.equal(entry.data.severity, 'Medium');
  });

  it('TC-05: +90s High reminder fires once without re-scheduling', async () => {
    clearLogcat();
    const dueMs = Date.now() + 90 * 1000;
    const dueDate = new Date(dueMs).toISOString();
    const reminder = await api.createReminder(senderToken, {
      title: 'TC05 Live Fire',
      due_date: dueDate,
      severity: 'High',
      recipient_id: testUserId,
    });
    reminder90sId = reminder.id;

    runMaestroFlow('e2e/flows/refresh-reminders.yaml');
    await sleep(1000);

    const scheduled = findEntry(reminder90sId, '0m');
    assert.ok(scheduled, `Missing scheduled entry reminder-${reminder90sId}`);
    assertTriggerApprox(scheduled.triggerMs, dueMs, 'TC05 trigger');
    assert.equal(scheduled.channelId, 'reminders-level-3');

    await pollForPostedNotification({
      titleIncludes: 'TC05 Live Fire',
      channelId: 'reminders-level-3',
      intervalMs: 3000,
      timeoutMs: 180000,
    });

    await sleep(3000);
    const entries = parseScheduledReminderEntries(getScheduledStoreXml()).filter(
      (entry) => entry.data.reminderId === reminder90sId,
    );
    assert.ok(entries.length <= 1, 'TC05 notification was duplicated');

    const logcat = getLogcat();
    assert.doesNotMatch(
      `${getScheduledStoreXml()}\n${logcat}`,
      /infinite|infinite loop|reschedul(?:e|ing).*reschedul/i,
    );
  });

  it('TC-06: past reminder is not scheduled', async () => {
    let pastId = 0;
    try {
      const reminder = await api.createReminder(senderToken, {
        title: 'TC06 Past Due',
        due_date: new Date(Date.now() - 5 * 60 * 1000).toISOString(),
        severity: 'Low',
        recipient_id: testUserId,
      });
      pastId = reminder.id;
    } catch {
      // The backend may reject past due dates; that is an expected API fallback.
    }

    runMaestroFlow('e2e/flows/refresh-reminders.yaml');
    await waitForStore(() => {
      const entries = parseScheduledReminderEntries(getScheduledStoreXml());
      return (
        (!pastId || entries.every((entry) => entry.data.reminderId !== pastId)) &&
        entries.every((entry) => entry.data.reminderId !== reminder90sId)
      );
    });

    const entries = parseScheduledReminderEntries(getScheduledStoreXml());
    if (pastId) {
      assert.equal(
        entries.filter((entry) => entry.data.reminderId === pastId).length,
        0,
        `Past reminder ${pastId} should not be scheduled`,
      );
    }
    assert.equal(
      entries.filter((entry) => entry.data.reminderId === reminder90sId).length,
      0,
      `Expired reminder ${reminder90sId} should not remain scheduled`,
    );
  });

  it('TC-07: outgoing reminder is ignored', async () => {
    const dueDate = new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString();
    const reminder = await api.createReminder(testUserToken, {
      title: 'TC07 Outgoing',
      due_date: dueDate,
      severity: 'Low',
      recipient_id: senderId,
    });

    runMaestroFlow('e2e/flows/refresh-reminders.yaml');
    await sleep(3000);
    const xml = getScheduledStoreXml();
    assert.doesNotMatch(xml, new RegExp(`reminder-${reminder.id}(?!\\d)`));
  });

  it('TC-08: repeated refresh and resume are deduplicated', async () => {
    runMaestroFlow('e2e/flows/refresh-reminders.yaml');
    runMaestroFlow('e2e/flows/refresh-reminders.yaml');
    runMaestroFlow('e2e/flows/refresh-reminders.yaml');

    sendAppToBackground();
    launchApp();
    await waitForStore(
      () =>
        findEntry(reminder48hId) !== undefined &&
        findEntry(reminder5hId) !== undefined,
      15000,
    );
    await sleep(2000);

    for (const id of [reminder48hId, reminder5hId]) {
      const entries = parseScheduledReminderEntries(getScheduledStoreXml()).filter(
        (entry) => entry.data.reminderId === id,
      );
      const uniqueIdentifiers = new Set(entries.map((entry) => entry.identifier));
      assert.equal(
        uniqueIdentifiers.size,
        entries.length,
        `Expected deduplicated entries for reminder-${id}`,
      );
      assert.ok(entries.length > 0, `Missing entries for reminder-${id}`);
    }
  });

  it('TC-09: completing a reminder cancels it', async () => {
    assert.ok(reminder5hId, 'TC-04 reminder ID is unavailable');
    runMaestroFlow('e2e/flows/refresh-reminders.yaml');
    await sleep(5000);
    runMaestroFlow('e2e/flows/complete-reminder.yaml', {
      REMINDER_ID: String(reminder5hId),
    });
    await sleep(3000);

    assert.equal(findEntry(reminder5hId), undefined);
    assert.ok(findEntry(reminder48hId), 'TC-03 reminder should remain scheduled');
  });

  it('TC-10: sender deletion is reconciled on resume', async () => {
    const dueDate = new Date(Date.now() + 10 * 60 * 60 * 1000).toISOString();
    const reminder = await api.createReminder(senderToken, {
      title: 'TC10 Delete on Resume',
      due_date: dueDate,
      severity: 'Medium',
      recipient_id: testUserId,
    });

    runMaestroFlow('e2e/flows/refresh-reminders.yaml');
    await waitForStore(() => findEntry(reminder.id, '6h') !== undefined);
    assert.ok(findEntry(reminder.id, '6h'), `Reminder ${reminder.id} was not scheduled`);

    await api.deleteReminder(senderToken, reminder.id);
    sendAppToBackground();
    await sleep(2000);
    launchApp();
    runMaestroFlow('e2e/flows/refresh-reminders.yaml');
    await waitForStore(() => findEntry(reminder.id) === undefined);

    assert.equal(findEntry(reminder.id), undefined);
    assert.ok(findEntry(reminder48hId), 'TC-03 reminder should remain scheduled');
  });

  it('TC-13: backgrounded app does not schedule local notification or come to foreground', async () => {
    try {
      sendAppToBackground();
      await sleep(2000);
      assert.equal(
        isAppInForeground(),
        false,
        'App should be in background before creating reminder',
      );

      const dueDate = new Date(Date.now() + 6 * 60 * 60 * 1000).toISOString();
      const reminder = await api.createReminder(senderToken, {
        title: 'TC13 Background No Schedule',
        due_date: dueDate,
        severity: 'Low',
        recipient_id: testUserId,
      });

      await sleep(5000);

      assert.equal(
        isAppInForeground(),
        false,
        'App should remain in background after reminder creation',
      );
      assert.equal(
        findEntry(reminder.id),
        undefined,
        `Backgrounded app should not schedule local notification for reminder-${reminder.id}`,
      );
    } finally {
      launchApp();
      await sleep(2000);
    }
  });

  it('TC-11: sign-out removes all reminder notifications', async () => {
    assert.ok(findEntry(reminder48hId), 'TC-03 reminder should be scheduled');
    runMaestroFlow('e2e/flows/sign-out.yaml');
    await sleep(2000);

    const xml = getScheduledStoreXml();
    assert.doesNotMatch(xml, /notification_request-reminder-/);
  });

  it('TC-12: denied notifications are safe and permission is restored', async () => {
    clearLogcat();
    try {
      pmRevoke(POST_NOTIFICATIONS);
      clearScheduledStore();
      runMaestroFlow('e2e/flows/login-dev-denied.yaml');
      runMaestroFlow('e2e/flows/refresh-reminders.yaml');
      await waitForStore(
        () => parseScheduledReminderEntries(getScheduledStoreXml()).length === 0,
      );

      assert.equal(
        parseScheduledReminderEntries(getScheduledStoreXml()).length,
        0,
        'Denied notification permission should leave the reminder store empty',
      );

      const logcat = getLogcat();
      assert.doesNotMatch(
        logcat,
        /UnavailabilityError|Unhandled promise rejection|FATAL EXCEPTION/i,
      );
    } finally {
      pmGrant(POST_NOTIFICATIONS);
    }
  });
});
