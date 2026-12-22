import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import {
  assertMetroReachable,
  clearLogcat,
  ensureEmulatorReady,
  getLogcat,
  getPostedNotificationsDump,
  getScheduledStoreXml,
  isAppInForeground,
  isEmulatorReady,
  pmClear,
  pmGrant,
  reversePort,
  sendAppToBackground,
  type EmulatorHandle,
} from '../helpers/adb.ts';
import { createE2eApiClient } from '../helpers/api.ts';
import {
  parseScheduledReminderEntries,
  type DecodedScheduledReminder,
} from '../helpers/assertions.ts';
import { assertMaestroInstalled, runMaestroFlow } from '../helpers/maestro.ts';

const POST_NOTIFICATIONS = 'android.permission.POST_NOTIFICATIONS';
const DEBUG_APK_PATH = path.resolve(
  process.cwd(),
  'android/app/build/outputs/apk/debug/app-debug.apk',
);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function installDebugApk(): void {
  assert.ok(
    existsSync(DEBUG_APK_PATH),
    `Debug APK not found at ${DEBUG_APK_PATH}. Run "make build-dev" first.`,
  );
  execFileSync('adb', ['-e', 'install', '-r', DEBUG_APK_PATH], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

function findEntry(id: number): DecodedScheduledReminder | undefined {
  return parseScheduledReminderEntries(getScheduledStoreXml()).find(
    (entry) => entry.data.reminderId === id,
  );
}

async function waitForPushTokenRegistration(timeoutMs = 20_000): Promise<string> {
  const deadline = Date.now() + timeoutMs;
  let lastLogcat = '';
  while (Date.now() < deadline) {
    lastLogcat = getLogcat();
    if (lastLogcat.includes('Device token updated on backend')) {
      return lastLogcat;
    }
    await sleep(1000);
  }
  throw new Error(
    `Timed out after ${timeoutMs}ms waiting for "Device token updated on backend" in logcat.\nRecent logcat:\n${lastLogcat.slice(-2000)}`,
  );
}

describe('FEAT-007 Android background push notification scheduling', { concurrency: 1 }, () => {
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

    installDebugApk();
    reversePort(8081);
    pmClear();
    pmGrant(POST_NOTIFICATIONS);
    clearLogcat();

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
    const registrationLogs = await waitForPushTokenRegistration(20_000);
    const tokenLine = registrationLogs
      .split('\n')
      .find((line) => line.includes('Expo Push Token:') || line.includes('Device token updated on backend'));
    if (tokenLine) {
      console.log(`[FEAT-007 E2E] Push registration confirmed: ${tokenLine.trim()}`);
    }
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

  it('TC-07-01: backgrounded app receives headless data-only push, posts announcement, and schedules local notification without coming to foreground', async () => {
    sendAppToBackground();
    await sleep(2000);
    assert.equal(
      isAppInForeground(),
      false,
      'App should be in background before creating reminder',
    );

    const dueMs = Date.now() + 6 * 60 * 60 * 1000;
    const dueDate = new Date(dueMs).toISOString();
    const reminder = await api.createReminder(senderToken, {
      title: 'TC0701 BG Push',
      due_date: dueDate,
      severity: 'Low',
      recipient_id: testUserId,
    });

    const timeoutMs = 45_000;
    const deadline = Date.now() + timeoutMs;
    let scheduledEntry: DecodedScheduledReminder | undefined;
    let announcementMatched = false;
    let lastPostedDump = '';

    while (Date.now() < deadline) {
      scheduledEntry = findEntry(reminder.id);
      lastPostedDump = getPostedNotificationsDump();
      announcementMatched =
        (lastPostedDump.includes('TC0701 BG Push') ||
          lastPostedDump.includes('New Reminder')) &&
        lastPostedDump.includes('default');

      if (scheduledEntry && announcementMatched) {
        break;
      }
      await sleep(1500);
    }

    assert.ok(
      scheduledEntry,
      `Timed out waiting for scheduled entry for reminder-${reminder.id} in SharedPreferencesNotificationsStore.xml.\nLogcat:\n${getLogcat().slice(-2000)}`,
    );
    assert.equal(scheduledEntry.channelId, 'reminders-level-1');
    assert.equal(scheduledEntry.data.source, 'local_reminder');
    assert.equal(scheduledEntry.data.reminderId, reminder.id);

    assert.ok(
      announcementMatched,
      `Timed out waiting for posted announcement notification ("TC0701 BG Push" or "New Reminder" on channel "default").\nLogcat:\n${getLogcat().slice(-2000)}`,
    );

    assert.equal(
      isAppInForeground(),
      false,
      'App should remain in background after handling headless push',
    );
  });
});
