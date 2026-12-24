import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import {
  APP_PACKAGE,
  assertMetroReachable,
  ensureEmulatorReady,
  getNotificationChannelsDump,
  getPostedNotificationsDump,
  getScheduledStoreXml,
  isEmulatorReady,
  pmClear,
  pmGrant,
  reversePort,
  type EmulatorHandle,
} from '../helpers/adb.ts';
import { createE2eApiClient } from '../helpers/api.ts';
import {
  assertAllChannelNotificationsStyled,
  assertChannelAbsent,
  assertChannelConfig,
  assertPostedHighNotificationStyling,
  assertPostedNotificationCategory,
  assertScheduledEntryHasColor,
  extractPostedNotificationRecords,
  parseScheduledReminderEntries,
  pollForPostedNotification,
  type DecodedScheduledReminder,
} from '../helpers/assertions.ts';
import { assertMaestroInstalled, runMaestroFlow } from '../helpers/maestro.ts';

const POST_NOTIFICATIONS = 'android.permission.POST_NOTIFICATIONS';
const ONE_MINUTE_MS = 60 * 1000;
const FIVE_MINUTES_MS = 5 * ONE_MINUTE_MS;
const TEN_MINUTES_MS = 10 * ONE_MINUTE_MS;
const FIFTEEN_MINUTES_MS = 15 * ONE_MINUTE_MS;
const THIRTY_MINUTES_MS = 30 * ONE_MINUTE_MS;
const ONE_HOUR_MS = 60 * ONE_MINUTE_MS;
const TWO_HOURS_MS = 2 * ONE_HOUR_MS;
const HIGH_LIGHT_COLOR_INT32 = -59580; // #FF1744 (0xFFFF1744)
const HIGH_VIBRATION_PATTERN = [0, 500, 200, 500, 200, 800];

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function findEntriesForReminder(id: number): DecodedScheduledReminder[] {
  return parseScheduledReminderEntries(getScheduledStoreXml()).filter(
    (entry) => entry.data.reminderId === id,
  );
}

function findEntry(id: number, slotKey: string): DecodedScheduledReminder | undefined {
  return findEntriesForReminder(id).find(
    (entry) => entry.identifier === `reminder-${id}-${slotKey}`,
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

function assertHighAnnouncementsAndChannelStyled(
  dump: string,
  highTitles: readonly string[],
): void {
  const appRecords = extractPostedNotificationRecords(dump, {
    packageName: APP_PACKAGE,
  });
  const highAnnouncements = appRecords.filter(
    (record) =>
      record.includes('New Reminder') &&
      highTitles.some((title) => record.includes(title)),
  );

  for (const announcement of highAnnouncements) {
    assert.ok(
      /\bchannel=reminders-level-3-v2(?![A-Za-z0-9_-])|\bmId='reminders-level-3-v2'/.test(
        announcement,
      ),
      `High push announcement was not posted on channel "reminders-level-3-v2": ${announcement.split('\n', 1)[0] ?? announcement}`,
    );
  }

  assertAllChannelNotificationsStyled(dump, {
    channelId: 'reminders-level-3-v2',
    packageName: APP_PACKAGE,
    category: 'reminder',
    colorHex: '0xffff1744',
  });
}

async function waitForStore(
  predicate: () => boolean,
  timeoutMs = 60_000,
  intervalMs = 1000,
): Promise<void> {
  const startedAt = Date.now();
  while (!predicate()) {
    if (Date.now() - startedAt >= timeoutMs) {
      throw new Error(
        `Timed out after ${timeoutMs}ms waiting for Android notification store state`,
      );
    }
    await sleep(intervalMs);
  }
}

describe('FEAT-012 High-priority Android notification escalation', { concurrency: 1 }, () => {
  const api = createE2eApiClient();
  let senderToken = '';
  let testUserToken = '';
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

  it('TC-12-01: migrates High channel to reminders-level-3-v2 with heavy vibration and #FF1744 lightColor and deletes legacy reminders-level-3', async () => {
    let dump = getNotificationChannelsDump();
    const deadline = Date.now() + 15_000;
    while (!dump.includes('reminders-level-3-v2') && Date.now() < deadline) {
      await sleep(1000);
      dump = getNotificationChannelsDump();
    }

    assertChannelConfig(dump, 'reminders-level-3-v2', {
      importance: [4, 5],
      lightColor: HIGH_LIGHT_COLOR_INT32,
      vibrationPattern: HIGH_VIBRATION_PATTERN,
      vibrationContains: [500, 200, 500, 200, 800],
    });
    assertChannelAbsent(dump, 'reminders-level-3');
  });

  it('TC-12-02: +2h High reminder schedules 1h, 30m, 10m, 5m, 1m, 0m, and overdue5m on reminders-level-3-v2 with #FF1744 and overdue copy', async () => {
    const dueMs = Date.now() + TWO_HOURS_MS;
    const reminder = await api.createReminder(senderToken, {
      title: 'TC12 High +2h',
      description: 'Verify 30m, overdue5m, and High color',
      due_date: new Date(dueMs).toISOString(),
      severity: 'High',
      recipient_id: testUserId,
    });

    runMaestroFlow('e2e/flows/refresh-reminders.yaml');
    await waitForStore(() => findEntriesForReminder(reminder.id).length >= 7);

    const expectedSlots: readonly { key: string; triggerMs: number }[] = [
      { key: '1h', triggerMs: dueMs - ONE_HOUR_MS },
      { key: '30m', triggerMs: dueMs - THIRTY_MINUTES_MS },
      { key: '10m', triggerMs: dueMs - TEN_MINUTES_MS },
      { key: '5m', triggerMs: dueMs - FIVE_MINUTES_MS },
      { key: '1m', triggerMs: dueMs - ONE_MINUTE_MS },
      { key: '0m', triggerMs: dueMs },
      { key: 'overdue5m', triggerMs: dueMs + FIVE_MINUTES_MS },
    ];

    const entries = findEntriesForReminder(reminder.id);
    assert.equal(
      entries.length,
      expectedSlots.length,
      `Expected ${expectedSlots.length} High slots, found ${entries.map((e) => e.identifier).join(', ')}`,
    );

    for (const expected of expectedSlots) {
      const entry = findEntry(reminder.id, expected.key);
      assert.ok(entry, `Missing High slot ${expected.key} for reminder-${reminder.id}`);
      assert.equal(entry.channelId, 'reminders-level-3-v2');
      assert.equal(entry.data.source, 'local_reminder');
      assert.equal(entry.data.severity, 'High');
      assert.equal(entry.data.slotKey, expected.key);
      assertTriggerApprox(entry.triggerMs, expected.triggerMs, `High slot ${expected.key}`);
      assertScheduledEntryHasColor(entry, '#FF1744', HIGH_LIGHT_COLOR_INT32);
    }

    const overdueEntry = findEntry(reminder.id, 'overdue5m');
    assert.ok(overdueEntry, 'Missing High overdue5m slot');
    assert.ok(
      overdueEntry.rawText.includes("You didn't do:"),
      `Expected High overdue5m title to include "You didn't do:", got rawText snippet: ${overdueEntry.rawText.slice(0, 200)}`,
    );

    const postedDump = getPostedNotificationsDump();
    const highChannelRecords = extractPostedNotificationRecords(postedDump, {
      packageName: APP_PACKAGE,
      channelId: 'reminders-level-3-v2',
    });
    const highAnnouncements = extractPostedNotificationRecords(postedDump, {
      packageName: APP_PACKAGE,
      textIncludes: 'TC12 High +2h',
    }).filter((record) => record.includes('New Reminder'));
    if (highChannelRecords.length > 0 || highAnnouncements.length > 0) {
      assertHighAnnouncementsAndChannelStyled(postedDump, ['TC12 High +2h']);
    }
  });

  it('TC-12-03: +2h Low reminder schedules 1h and overdue5m on reminders-level-1 with overdue copy', async () => {
    const dueMs = Date.now() + TWO_HOURS_MS;
    const reminder = await api.createReminder(senderToken, {
      title: 'TC12 Low +2h',
      description: 'Verify Low 1h and overdue5m',
      due_date: new Date(dueMs).toISOString(),
      severity: 'Low',
      recipient_id: testUserId,
    });

    runMaestroFlow('e2e/flows/refresh-reminders.yaml');
    await waitForStore(() => findEntriesForReminder(reminder.id).length >= 2);

    const expectedSlots: readonly { key: string; triggerMs: number }[] = [
      { key: '1h', triggerMs: dueMs - ONE_HOUR_MS },
      { key: 'overdue5m', triggerMs: dueMs + FIVE_MINUTES_MS },
    ];

    const entries = findEntriesForReminder(reminder.id);
    assert.equal(
      entries.length,
      expectedSlots.length,
      `Expected ${expectedSlots.length} Low slots, found ${entries.map((e) => e.identifier).join(', ')}`,
    );

    for (const expected of expectedSlots) {
      const entry = findEntry(reminder.id, expected.key);
      assert.ok(entry, `Missing Low slot ${expected.key} for reminder-${reminder.id}`);
      assert.equal(entry.channelId, 'reminders-level-1');
      assert.equal(entry.data.source, 'local_reminder');
      assert.equal(entry.data.severity, 'Low');
      assert.equal(entry.data.slotKey, expected.key);
      assertTriggerApprox(entry.triggerMs, expected.triggerMs, `Low slot ${expected.key}`);
    }

    const overdueEntry = findEntry(reminder.id, 'overdue5m');
    assert.ok(overdueEntry, 'Missing Low overdue5m slot');
    assert.ok(
      overdueEntry.rawText.includes("You didn't do:"),
      `Expected Low overdue5m title to include "You didn't do:"`,
    );
  });

  it('TC-12-04: +2h Medium reminder schedules 1h, 15m, 0m, and overdue5m on reminders-level-2', async () => {
    const dueMs = Date.now() + TWO_HOURS_MS;
    const reminder = await api.createReminder(senderToken, {
      title: 'TC12 Medium +2h',
      description: 'Verify Medium cadence and overdue5m',
      due_date: new Date(dueMs).toISOString(),
      severity: 'Medium',
      recipient_id: testUserId,
    });

    runMaestroFlow('e2e/flows/refresh-reminders.yaml');
    await waitForStore(() => findEntriesForReminder(reminder.id).length >= 4);

    const expectedSlots: readonly { key: string; triggerMs: number }[] = [
      { key: '1h', triggerMs: dueMs - ONE_HOUR_MS },
      { key: '15m', triggerMs: dueMs - FIFTEEN_MINUTES_MS },
      { key: '0m', triggerMs: dueMs },
      { key: 'overdue5m', triggerMs: dueMs + FIVE_MINUTES_MS },
    ];

    const entries = findEntriesForReminder(reminder.id);
    assert.equal(
      entries.length,
      expectedSlots.length,
      `Expected ${expectedSlots.length} Medium slots, found ${entries.map((e) => e.identifier).join(', ')}`,
    );

    for (const expected of expectedSlots) {
      const entry = findEntry(reminder.id, expected.key);
      assert.ok(entry, `Missing Medium slot ${expected.key} for reminder-${reminder.id}`);
      assert.equal(entry.channelId, 'reminders-level-2');
      assert.equal(entry.data.source, 'local_reminder');
      assert.equal(entry.data.severity, 'Medium');
      assert.equal(entry.data.slotKey, expected.key);
      assertTriggerApprox(entry.triggerMs, expected.triggerMs, `Medium slot ${expected.key}`);
    }
  });

  it('TC-12-05: posted High Android notification sets category=reminder and High-priority styling', async () => {
    const dueMs = Date.now() + 70 * 1000;
    const reminder = await api.createReminder(senderToken, {
      title: 'TC12 Live Category',
      due_date: new Date(dueMs).toISOString(),
      severity: 'High',
      recipient_id: testUserId,
    });

    runMaestroFlow('e2e/flows/refresh-reminders.yaml');
    await waitForStore(() => findEntry(reminder.id, '0m') !== undefined);

    const scheduled0m = findEntry(reminder.id, '0m');
    assert.ok(scheduled0m, `Missing 0m slot for reminder-${reminder.id}`);
    assert.equal(scheduled0m.channelId, 'reminders-level-3-v2');

    const dump = await pollForPostedNotification({
      titleIncludes: 'TC12 Live Category',
      channelId: 'reminders-level-3-v2',
      intervalMs: 3000,
      timeoutMs: 180_000,
    });

    assertPostedNotificationCategory(dump, {
      titleIncludes: 'TC12 Live Category',
      channelId: 'reminders-level-3-v2',
      category: 'reminder',
    });

    assertPostedHighNotificationStyling(dump, {
      titleIncludes: 'TC12 Live Category',
      channelId: 'reminders-level-3-v2',
    });

    assertHighAnnouncementsAndChannelStyled(dump, [
      'TC12 High +2h',
      'TC12 Live Category',
    ]);
  });
});
