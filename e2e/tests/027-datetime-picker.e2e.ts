import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { after, before, describe, it } from 'node:test';
import {
  assertMetroReachable,
  ensureEmulatorReady,
  pmClear,
  pmGrant,
  reversePort,
  type EmulatorHandle,
} from '../helpers/adb.ts';
import { createE2eApiClient } from '../helpers/api.ts';
import { assertMaestroInstalled, runMaestroFlow } from '../helpers/maestro.ts';

const POST_NOTIFICATIONS = 'android.permission.POST_NOTIFICATIONS';
const REMINDER_PREFIX = 'E2E-027-PICKER-';
const EMULATOR_SERIALS = {
  pixel_34: 'emulator-5554',
  galaxy_s25_34: 'emulator-5556',
} as const;

type E2eAvdName = keyof typeof EMULATOR_SERIALS;

function selectedAvd(): E2eAvdName {
  const serial = process.env.ANDROID_SERIAL?.trim();
  const configuredAvd = process.env.E2E_AVD?.trim();
  const avdFromSerial = serial
    ? (Object.keys(EMULATOR_SERIALS) as E2eAvdName[]).find(
        (avdName) => EMULATOR_SERIALS[avdName] === serial,
      )
    : undefined;
  assert.ok(!serial || avdFromSerial, `Unsupported E2E emulator serial: ${serial}`);
  assert.ok(
    !configuredAvd || configuredAvd in EMULATOR_SERIALS,
    `Unsupported E2E AVD: ${configuredAvd}`,
  );
  assert.ok(
    !avdFromSerial || !configuredAvd || avdFromSerial === configuredAvd,
    `ANDROID_SERIAL=${serial} does not match E2E_AVD=${configuredAvd}`,
  );
  return (avdFromSerial ?? configuredAvd ?? 'pixel_34') as E2eAvdName;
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
  assert.ok(
    hostname === 'localhost' ||
      hostname === '127.0.0.1' ||
      hostname === '0.0.0.0' ||
      hostname === '::1' ||
      hostname === '[::1]' ||
      hostname === 'host.docker.internal' ||
      hostname.endsWith('.local') ||
      /^10\./.test(hostname) ||
      /^192\.168\./.test(hostname) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(hostname),
    `E2E API must target a local FastAPI backend; got ${baseUrl}`,
  );
}

function shouldSkipMetro(): boolean {
  return (
    process.env.E2E_RELEASE_APK === 'true' ||
    process.env.E2E_SKIP_METRO === 'true' ||
    process.env.SKIP_METRO === 'true'
  );
}

describe('FEAT-027 create reminder date/time picker', { concurrency: 1 }, () => {
  const api = createE2eApiClient();
  let emulatorHandle: EmulatorHandle | undefined;
  let testUserToken = '';
  let testUserId = 0;
  let friendUsername = '';

  const onTerminationSignal = (signal: NodeJS.Signals): void => {
    void (emulatorHandle?.stop() ?? Promise.resolve()).finally(() => {
      process.exit(signal === 'SIGINT' ? 130 : 143);
    });
  };

  before(async () => {
    assertLocalDevBackendConfiguration(api.baseUrl);
    assertMaestroInstalled();
    const skipMetro = shouldSkipMetro();
    if (!skipMetro) {
      await assertMetroReachable(8081);
    }

    const avdName = selectedAvd();
    emulatorHandle = await ensureEmulatorReady({ avdName });
    const serial = process.env.ANDROID_SERIAL?.trim();
    if (serial) {
      assert.equal(serial, EMULATOR_SERIALS[avdName]);
    }
    const actualSerial = execFileSync(
      'adb',
      serial ? ['-s', serial, 'get-serialno'] : ['-e', 'get-serialno'],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
    ).trim();
    assert.equal(
      actualSerial,
      EMULATOR_SERIALS[avdName],
      `E2E_AVD=${avdName} must run on ${EMULATOR_SERIALS[avdName]}; use one serial per run`,
    );
    if (!skipMetro) {
      reversePort(8081);
    }
    pmClear();
    pmGrant(POST_NOTIFICATIONS);

    testUserToken = await api.loginTestUser();
    const senderToken = await api.loginSender();
    const [testUser, sender] = await Promise.all([
      api.getMe(testUserToken),
      api.getMe(senderToken),
    ]);
    testUserId = testUser.id;
    await api.ensureFriendship(testUserToken, sender.username, senderToken);
    await api.ensureFriendship(senderToken, testUser.username, testUserToken);
    const friends = await api.listFriends(testUserToken);
    const senderFriend = friends.find((friend) => friend.id === sender.id);
    if (!senderFriend) {
      throw new Error('FEAT-027 E2E sender is not a friend of the test user');
    }
    friendUsername = senderFriend.username;

    process.once('SIGINT', onTerminationSignal);
    process.once('SIGTERM', onTerminationSignal);
    runMaestroFlow('e2e/flows/login-dev.yaml');
  });

  after(async () => {
    process.off('SIGINT', onTerminationSignal);
    process.off('SIGTERM', onTerminationSignal);
    try {
      if (testUserToken && testUserId) {
        const reminders = await api.listReminders(testUserToken);
        const createdByTest = reminders.filter(
          (reminder) =>
            reminder.creator_id === testUserId &&
            reminder.title.startsWith(REMINDER_PREFIX),
        );
        await Promise.all(
          createdByTest.map((reminder) => api.deleteReminder(testUserToken, reminder.id)),
        );
      }
    } finally {
      await emulatorHandle?.stop();
    }
  });

  it('adjusts by an hour, keeps date/time dialogs independent, and creates a clean due timestamp', async () => {
    const title = `${REMINDER_PREFIX}${Date.now()}`;
    runMaestroFlow('e2e/flows/verify-datetime-picker.yaml', {
      REMINDER_TITLE: title,
      FRIEND_USERNAME: friendUsername,
    });

    const reminders = await api.listReminders(testUserToken);
    const created = reminders.find(
      (reminder) => reminder.creator_id === testUserId && reminder.title === title,
    );
    if (!created) {
      throw new Error(`Created reminder "${title}" was not found through the API`);
    }

    const dueDate = new Date(created.due_date);
    assert.ok(!Number.isNaN(dueDate.getTime()), 'Expected a valid due_date timestamp');
    assert.equal(dueDate.getUTCSeconds(), 0, 'Expected seconds to be zero');
    assert.equal(dueDate.getUTCMilliseconds(), 0, 'Expected milliseconds to be zero');
    assert.equal(dueDate.getUTCMinutes() % 5, 0, 'Expected a five-minute rounded due minute');

    const minutesUntilDue = (dueDate.getTime() - Date.now()) / 60_000;
    assert.ok(
      minutesUntilDue >= 50 && minutesUntilDue <= 70,
      `Expected a due time about one hour ahead, got ${minutesUntilDue.toFixed(1)} minutes`,
    );
  });
});
