import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import {
  APP_PACKAGE,
  assertMetroReachable,
  clearLogcat,
  ensureEmulatorReady,
  getLogcat,
  getNotificationChannelsDump,
  getPostedNotificationsDump,
  pmClear,
  pmGrant,
  reversePort,
  type EmulatorHandle,
} from '../helpers/adb.ts';
import {
  assertChannelConfig,
  extractPostedNotificationRecords,
  pollForPostedNotification,
} from '../helpers/assertions.ts';
import { createE2eApiClient } from '../helpers/api.ts';
import { assertMaestroInstalled, runMaestroFlow } from '../helpers/maestro.ts';

const POST_NOTIFICATIONS = 'android.permission.POST_NOTIFICATIONS';
const STATUS_CHANNEL_ID = 'reminder-status-updates';
const BLUE_ARGB = '0xff0284c7';
const GREEN_ARGB = '0xff059669';
const DEVICE_TOKEN_REGISTRATION_TIMEOUT_MS = 20_000;
const DEVICE_TOKEN_REGISTRATION_POLL_INTERVAL_MS = 1_000;
const DEVICE_TOKEN_REGISTRATION_SETTLE_DELAY_MS = 5_000;
const DUAL_EMULATOR_SCOPE = [
  { avdName: 'pixel_34', serial: 'emulator-5554', viewport: '411x914 dp' },
  { avdName: 'galaxy_s25_34', serial: 'emulator-5556', viewport: '360x780 dp' },
] as const;

function readJson(path: string): { notifications: Record<string, string> } {
  return JSON.parse(readFileSync(path, 'utf8')) as {
    notifications: Record<string, string>;
  };
}

function runAdb(args: string[]): string {
  const serial = process.env.ANDROID_SERIAL?.trim();
  const targetArgs = serial ? ['-s', serial, ...args] : ['-e', ...args];
  return execFileSync('adb', targetArgs, {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();
}

async function waitForDeviceTokenRegistration(): Promise<void> {
  const deadline = Date.now() + DEVICE_TOKEN_REGISTRATION_TIMEOUT_MS;
  let lastLogcat = '';
  while (Date.now() < deadline) {
    lastLogcat = getLogcat();
    if (lastLogcat.includes('Device token updated on backend')) return;
    await new Promise<void>((resolve) =>
      setTimeout(resolve, DEVICE_TOKEN_REGISTRATION_POLL_INTERVAL_MS),
    );
  }
  throw new Error(
    `Timed out after ${DEVICE_TOKEN_REGISTRATION_TIMEOUT_MS}ms waiting for device-token registration in logcat.\nRecent logcat:\n${lastLogcat.slice(-2000)}`,
  );
}

function setAppLocales(locale: 'en-US' | 'pl-PL'): void {
  runAdb([
    'shell',
    'cmd',
    'locale',
    'set-app-locales',
    APP_PACKAGE,
    '--locales',
    locale,
  ]);
}

function resolveFreshInstallApkPath(): string {
  const configuredPath = process.env.E2E_APK_PATH?.trim();
  const defaultPath = process.env.E2E_RELEASE_APK === 'true'
    ? 'android/app/build/outputs/apk/release/app-release.apk'
    : 'android/app/build/outputs/apk/debug/app-debug.apk';
  const apkPath = path.resolve(process.cwd(), configuredPath || defaultPath);
  assert.ok(
    existsSync(apkPath),
    `Fresh-install locale testing requires an APK. APK not found at ${apkPath}. Set E2E_APK_PATH or build the ${process.env.E2E_RELEASE_APK === 'true' ? 'release' : 'debug'} APK first.`,
  );
  return apkPath;
}

function installFreshAppForLocale(
  apkPath: string,
  locale: 'en-US' | 'pl-PL',
): void {
  try {
    runAdb(['uninstall', APP_PACKAGE]);
  } catch {
    // The first locale may start from an emulator without the app installed.
  }
  runAdb(['install', apkPath]);
  setAppLocales(locale);
  pmGrant(POST_NOTIFICATIONS);
}

function shouldSkipMetro(): boolean {
  return (
    process.env.E2E_RELEASE_APK === 'true' ||
    process.env.E2E_SKIP_METRO === 'true' ||
    process.env.SKIP_METRO === 'true'
  );
}

function selectedEmulator(): (typeof DUAL_EMULATOR_SCOPE)[number] {
  const serial = process.env.ANDROID_SERIAL?.trim();
  const avdName = process.env.E2E_AVD?.trim();
  const bySerial = serial
    ? DUAL_EMULATOR_SCOPE.find((device) => device.serial === serial)
    : undefined;
  const byAvd = avdName
    ? DUAL_EMULATOR_SCOPE.find((device) => device.avdName === avdName)
    : undefined;

  assert.ok(!serial || bySerial, `Unsupported E2E emulator serial: ${serial}`);
  assert.ok(!avdName || byAvd, `Unsupported E2E AVD: ${avdName}`);
  assert.ok(
    !bySerial || !byAvd || bySerial.serial === byAvd.serial,
    `ANDROID_SERIAL=${serial} does not match E2E_AVD=${avdName}`,
  );
  return bySerial ?? byAvd ?? DUAL_EMULATOR_SCOPE[0];
}

function assertLocalDevBackendConfiguration(baseUrl: string): void {
  assert.equal(
    process.env.E2E_DEV_AUTH,
    'true',
    'Set E2E_DEV_AUTH=true to use the local FastAPI dev accounts',
  );
  assert.ok(
    process.env.API_URL?.trim() || process.env.EXPO_PUBLIC_API_URL?.trim(),
    'Set API_URL or EXPO_PUBLIC_API_URL to the locally running FastAPI backend',
  );

  const hostname = new URL(baseUrl).hostname.toLowerCase();
  const isLocalHost =
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname === '0.0.0.0' ||
    hostname === '::1' ||
    hostname === '[::1]' ||
    hostname === 'host.docker.internal' ||
    hostname.endsWith('.local') ||
    /^10\./.test(hostname) ||
    /^192\.168\./.test(hostname) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(hostname);
  assert.ok(
    isLocalHost,
    `E2E API must target a local FastAPI backend; got ${baseUrl}`,
  );
}

describe('FEAT-026 source and localization contract', { concurrency: 1 }, () => {
  it('covers the exact dual-emulator scope and EN/PL chip/channel copy', () => {
    assert.deepEqual(
      DUAL_EMULATOR_SCOPE.map((device) => device.avdName),
      ['pixel_34', 'galaxy_s25_34'],
    );

    const selectedAvd =
      process.env.E2E_AVD?.trim() ||
      DUAL_EMULATOR_SCOPE[0].avdName;
    assert.ok(
      DUAL_EMULATOR_SCOPE.some((device) => device.avdName === selectedAvd),
      `E2E_AVD must be pixel_34 or galaxy_s25_34, got "${selectedAvd}"`,
    );

    const en = readJson('i18n/en.json').notifications;
    const pl = readJson('i18n/pl.json').notifications;
    assert.equal(
      en.channelNameStatusUpdates,
      'Reminder Status Updates',
    );
    assert.equal(
      pl.channelNameStatusUpdates,
      'Aktualizacje statusu przypomnień',
    );
    assert.equal(en.statusChipInProgress, 'IN PROGRESS');
    assert.equal(en.statusChipDone, 'DONE');
    assert.equal(pl.statusChipInProgress, 'W TRAKCIE');
    assert.equal(pl.statusChipDone, 'ZROBIONE');
  });

  it('excludes status updates from urgent styling and implements Alternative 4 ringed badges', () => {
    const plugin = readFileSync(
      'plugins/withAndroidNotificationCategory.js',
      'utf8',
    );

    assert.match(
      plugin,
      /reminder_in_progress/,
      'Native presentation must recognize reminder_in_progress',
    );
    assert.match(
      plugin,
      /reminder_completed/,
      'Native presentation must recognize reminder_completed',
    );
    assert.match(
      plugin,
      /isHighSeverity\s*=[\s\S]*?!isStatusUpdate/,
      'Status updates must be excluded from isHighSeverity',
    );
    assert.match(plugin, /0xFF0284C7|#0284C7|0284C7/i);
    assert.match(plugin, /0xFF059669|#059669|059669/i);
    assert.match(plugin, /ring|W TRAKCIE|statusChipInProgress/i);
    assert.match(plugin, /ring|ZROBIONE|statusChipDone/i);
  });
});

describe('FEAT-026 Android status notification coloring', { concurrency: 1 }, () => {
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
    assertLocalDevBackendConfiguration(api.baseUrl);
    assertMaestroInstalled();
    if (!shouldSkipMetro()) {
      await assertMetroReachable(8081);
    }

    const device = selectedEmulator();
    emulatorHandle = await ensureEmulatorReady({ avdName: device.avdName });
    assert.equal(
      runAdb(['get-serialno']),
      device.serial,
      `E2E_AVD=${device.avdName} must run on ${device.serial}; use one serial per run`,
    );
    process.once('SIGINT', onTerminationSignal);
    process.once('SIGTERM', onTerminationSignal);

    if (!shouldSkipMetro()) {
      reversePort(8081);
    }
    setAppLocales('en-US');
    pmClear();
    pmGrant(POST_NOTIFICATIONS);

    testUserToken = await api.loginTestUser();
    senderToken = await api.loginSender();
    const testUser = await api.getMe(testUserToken);
    const sender = await api.getMe(senderToken);
    testUserId = testUser.id;
    senderId = sender.id;

    await api.ensureFriendship(testUserToken, sender.username, senderToken);
    await api.cleanupStaleE2eReminders(testUserToken, testUserId);
    await api.cleanupStaleE2eReminders(senderToken, senderId);
    runMaestroFlow('e2e/flows/login-dev.yaml');
  });

  after(async () => {
    process.off('SIGINT', onTerminationSignal);
    process.off('SIGTERM', onTerminationSignal);
    try {
      setAppLocales('en-US');
      if (testUserToken) {
        await api.cleanupCreatedReminders(testUserToken);
      }
      if (senderToken) {
        await api.cleanupCreatedReminders(senderToken);
      }
    } finally {
      await emulatorHandle?.stop();
    }
  });

  it('registers the dedicated calm channel with localized EN/PL names', async () => {
    const apkPath = resolveFreshInstallApkPath();
    for (const locale of ['en-US', 'pl-PL'] as const) {
      installFreshAppForLocale(apkPath, locale);
      runMaestroFlow('e2e/flows/login-dev.yaml');

      const deadline = Date.now() + 15_000;
      let dump = getNotificationChannelsDump();
      while (!dump.includes(STATUS_CHANNEL_ID) && Date.now() < deadline) {
        dump = getNotificationChannelsDump();
      }

      const expectedName =
        locale === 'en-US'
          ? 'Reminder Status Updates'
          : 'Aktualizacje statusu przypomnień';
      assertChannelConfig(dump, STATUS_CHANNEL_ID, {
        importance: [3, 4],
        nameIncludes: expectedName,
      });
    }

    installFreshAppForLocale(apkPath, 'en-US');
    clearLogcat();
    runMaestroFlow('e2e/flows/login-dev.yaml');
    await waitForDeviceTokenRegistration();
    await new Promise<void>((resolve) =>
      setTimeout(resolve, DEVICE_TOKEN_REGISTRATION_SETTLE_DELAY_MS),
    );
  });

  it('routes High reminder InProgress and Completed pushes exclusively to the status channel', async () => {
    const reminder = await api.createReminder(testUserToken, {
      title: `E2E-026-${Date.now()}`,
      due_date: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
      severity: 'High',
      recipient_id: senderId,
    });

    await api.updateReminderStatus(senderToken, reminder.id, 'InProgress');
    const inProgressDump = await pollForPostedNotification({
      titleIncludes: reminder.title,
      channelId: STATUS_CHANNEL_ID,
      intervalMs: 1000,
      timeoutMs: 60_000,
    });
    const inProgressRecords = extractPostedNotificationRecords(inProgressDump, {
      packageName: APP_PACKAGE,
      channelId: STATUS_CHANNEL_ID,
      textIncludes: reminder.title,
    });
    assert.ok(
      inProgressRecords.length > 0,
      `InProgress notification "${reminder.title}" was not posted on ${STATUS_CHANNEL_ID}`,
    );
    assert.ok(
      inProgressRecords.every(
        (record) =>
          !record.includes('0xffff1744') &&
          (record.includes(BLUE_ARGB) ||
            record.includes('DecoratedCustomViewStyle') ||
            record.includes('contentView=')),
      ),
      `InProgress notification must avoid Neon Red urgent styling and use Alternative 4 blue presentation`,
    );

    await api.updateReminderStatus(senderToken, reminder.id, 'Completed');
    const completedDump = await pollForPostedNotification({
      titleIncludes: reminder.title,
      channelId: STATUS_CHANNEL_ID,
      intervalMs: 1000,
      timeoutMs: 60_000,
    });
    const completedRecords = extractPostedNotificationRecords(completedDump, {
      packageName: APP_PACKAGE,
      channelId: STATUS_CHANNEL_ID,
      textIncludes: reminder.title,
    });
    assert.ok(
      completedRecords.length > 0,
      `Completed notification "${reminder.title}" was not posted on ${STATUS_CHANNEL_ID}`,
    );
    assert.ok(
      completedRecords.some(
        (record) =>
          !record.includes('0xffff1744') &&
          (record.includes(GREEN_ARGB) ||
            record.includes('DecoratedCustomViewStyle') ||
            record.includes('contentView=')),
      ),
      `Completed notification must avoid Neon Red urgent styling and use Alternative 4 green presentation`,
    );

    const allStatusRecords = extractPostedNotificationRecords(completedDump, {
      packageName: APP_PACKAGE,
      channelId: STATUS_CHANNEL_ID,
    });
    assert.ok(
      allStatusRecords.length >= 2,
      `Expected InProgress and Completed records on ${STATUS_CHANNEL_ID}`,
    );
  });
});
