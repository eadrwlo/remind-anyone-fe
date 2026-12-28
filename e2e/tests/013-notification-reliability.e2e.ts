import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import {
  APP_PACKAGE,
  assertMetroReachable,
  ensureEmulatorReady,
  getForegroundWindowDump,
  getPostedNotificationsDump,
  isAppInForeground,
  isEmulatorReady,
  launchApp,
  pmClear,
  pmGrant,
  reversePort,
  type EmulatorHandle,
} from '../helpers/adb.ts';
import { extractPostedNotificationRecords } from '../helpers/assertions.ts';
import { assertMaestroInstalled, runMaestroFlow } from '../helpers/maestro.ts';

const POST_NOTIFICATIONS = 'android.permission.POST_NOTIFICATIONS';
const TEST_ALERT_TITLES = [
  'Test High-Priority Alert',
  'Testowy alert wysokiego priorytetu',
] as const;

function shouldSkipMetro(): boolean {
  return (
    process.env.E2E_RELEASE_APK === 'true' ||
    process.env.E2E_SKIP_METRO === 'true' ||
    process.env.SKIP_METRO === 'true'
  );
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function hasPostedTestAlert(dump: string): boolean {
  const appRecords = extractPostedNotificationRecords(dump, {
    packageName: APP_PACKAGE,
  });

  const matchingRecord = appRecords.find(
    (record) =>
      record.includes('isTest') ||
      TEST_ALERT_TITLES.some((title) => record.includes(title)),
  );
  if (matchingRecord !== undefined) {
    return true;
  }

  if (!dump.includes('NotificationRecord(')) {
    return (
      dump.includes(APP_PACKAGE) &&
      (dump.includes('isTest') ||
        TEST_ALERT_TITLES.some((title) => dump.includes(title)))
    );
  }

  return false;
}

describe('FEAT-013 Android notification reliability & test alert', { concurrency: 1 }, () => {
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

    runMaestroFlow('e2e/flows/login-dev.yaml');
  });

  after(async () => {
    process.off('SIGINT', onTerminationSignal);
    process.off('SIGTERM', onTerminationSignal);
    try {
      if (isEmulatorReady()) {
        pmGrant(POST_NOTIFICATIONS);
      }
    } finally {
      await emulatorHandle?.stop();
    }
  });

  it('TC-13-01: Profile Notification Reliability card renders statuses and Send Test Alert posts a +3s notification', async () => {
    runMaestroFlow('e2e/flows/verify-notification-reliability.yaml');

    await sleep(4000);

    const deadline = Date.now() + 8000;
    let dump = getPostedNotificationsDump();
    while (!hasPostedTestAlert(dump) && Date.now() < deadline) {
      await sleep(1000);
      dump = getPostedNotificationsDump();
    }

    assert.ok(
      hasPostedTestAlert(dump),
      `Expected posted test notification from ${APP_PACKAGE} with isTest or title (${TEST_ALERT_TITLES.join(' / ')}) in dumpsys notification`,
    );
  });

  it('TC-13-02: Profile Battery Usage action opens Android battery optimization settings', async () => {
    launchApp();
    await sleep(1500);

    runMaestroFlow('e2e/flows/open-battery-settings.yaml');
    await sleep(2000);

    const windowDump = getForegroundWindowDump();
    assert.ok(
      /com\.android\.settings/i.test(windowDump) || !isAppInForeground(),
      'Expected Profile battery settings action to open Android Settings',
    );
  });
});
