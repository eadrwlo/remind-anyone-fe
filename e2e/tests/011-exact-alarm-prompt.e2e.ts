import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { after, before, describe, it } from 'node:test';
import {
  APP_PACKAGE,
  assertMetroReachable,
  ensureEmulatorReady,
  getAlarmsDump,
  getForegroundWindowDump,
  getScheduledStoreXml,
  isAppInForeground,
  isEmulatorReady,
  launchApp,
  pmClear,
  pmGrant,
  reversePort,
  type EmulatorHandle,
} from '../helpers/adb.ts';
import { createE2eApiClient } from '../helpers/api.ts';
import { parseScheduledReminderEntries } from '../helpers/assertions.ts';
import { assertMaestroInstalled, runMaestroFlow } from '../helpers/maestro.ts';

const POST_NOTIFICATIONS = 'android.permission.POST_NOTIFICATIONS';

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseAppAlarmBlocks(alarmsDump: string): string[] {
  const lines = alarmsDump.split('\n');
  const blocks: string[] = [];

  for (let i = 0; i < lines.length; i += 1) {
    const startMatch = /^(\s*)[^\n]*Alarm\{/.exec(lines[i]);
    if (!startMatch) continue;

    const baseIndent = startMatch[1].length;
    const blockLines = [lines[i]];
    for (let j = i + 1; j < lines.length; j += 1) {
      const line = lines[j];
      if (!line.trim()) break;
      const lineIndent = /^(\s*)/.exec(line)?.[1].length ?? 0;
      if (lineIndent <= baseIndent) break;
      blockLines.push(line);
    }

    const block = blockLines.join('\n');
    if (block.includes(APP_PACKAGE)) {
      blocks.push(block);
    }
  }

  return blocks;
}

describe('FEAT-011 Android exact alarm prompt & scheduling', { concurrency: 1 }, () => {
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
  });

  after(async () => {
    process.off('SIGINT', onTerminationSignal);
    process.off('SIGTERM', onTerminationSignal);
    try {
      if (isEmulatorReady()) {
        pmGrant(POST_NOTIFICATIONS);
        try {
          execFileSync('adb', [
            '-e',
            'shell',
            'appops',
            'set',
            APP_PACKAGE,
            'SCHEDULE_EXACT_ALARM',
            'default',
          ]);
        } catch {
          // Best-effort cleanup if emulator does not allow resetting appops.
        }
      }
      await api.cleanupCreatedReminders(senderToken);
      await api.cleanupCreatedReminders(testUserToken);
    } finally {
      await emulatorHandle?.stop();
    }
  });

  it('TC-11-01: first authenticated launch on Android 12+ shows ExactAlarmPromptModal and dismisses cleanly', () => {
    runMaestroFlow('e2e/flows/exact-alarm-first-launch.yaml');
  });

  it('TC-11-02: relaunch does not show modal again and Profile fallback opens Android Settings', async () => {
    runMaestroFlow('e2e/flows/exact-alarm-relaunch-and-profile.yaml');
    await sleep(2000);

    const windowDump = getForegroundWindowDump();
    assert.ok(
      /com\.android\.settings/i.test(windowDump) || !isAppInForeground(),
      'Expected Profile exact-alarm action to open Android Settings',
    );
  });

  it('TC-11-03: granting SCHEDULE_EXACT_ALARM schedules exact alarms (windowLength=0) in dumpsys alarm', async () => {
    execFileSync('adb', [
      '-e',
      'shell',
      'appops',
      'set',
      APP_PACKAGE,
      'SCHEDULE_EXACT_ALARM',
      'allow',
    ]);

    launchApp();
    await sleep(1500);

    const dueMs = Date.now() + 2 * 60 * 60 * 1000;
    const reminder = await api.createReminder(senderToken, {
      title: 'TC11 +2h Exact Alarm',
      description: 'Verify exact alarm windowLength=0',
      due_date: new Date(dueMs).toISOString(),
      severity: 'Low',
      recipient_id: testUserId,
    });

    runMaestroFlow('e2e/flows/refresh-reminders.yaml');
    await sleep(3000);

    const scheduledEntries = parseScheduledReminderEntries(getScheduledStoreXml());
    assert.ok(
      scheduledEntries.some((entry) => entry.data.reminderId === reminder.id),
      `Expected reminder-${reminder.id} to be scheduled in notification store`,
    );

    const alarmsDump = getAlarmsDump();
    const appBlocks = parseAppAlarmBlocks(alarmsDump);
    const notificationBlocks = appBlocks.filter((block) =>
      block.includes('expo.modules.notifications.NOTIFICATION_EVENT'),
    );
    const targetBlocks =
      notificationBlocks.length > 0 ? notificationBlocks : appBlocks;

    assert.ok(
      targetBlocks.length > 0,
      `Expected a pending alarm for ${APP_PACKAGE} in dumpsys alarm`,
    );

    const exactPendingBlock = targetBlocks.find(
      (block) =>
        /\bwindow=0\b/.test(block) ||
        (!/\bwindow=\+/.test(block) && /\bflags=0x[0-9a-f]+/i.test(block)),
    );
    const exactHistoryLine = alarmsDump
      .split('\n')
      .find(
        (line) =>
          line.includes(APP_PACKAGE) &&
          line.includes('expo.modules.notifications.NOTIFICATION_EVENT') &&
          /\bWL=0\b/.test(line),
      );

    assert.ok(
      exactPendingBlock !== undefined || exactHistoryLine !== undefined,
      `Expected exact alarm (window=0 or WL=0) for ${APP_PACKAGE} in dumpsys alarm.\nMatching blocks:\n${targetBlocks.join('\n---\n')}`,
    );

    runMaestroFlow('e2e/flows/verify-exact-alarm-enabled.yaml');
  });
});
