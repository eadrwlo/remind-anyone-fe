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
import { createE2eApiClient } from '../helpers/api.ts';
import { assertMaestroInstalled, runMaestroFlow } from '../helpers/maestro.ts';

const POST_NOTIFICATIONS = 'android.permission.POST_NOTIFICATIONS';
const INVITER_USERNAME = 'e2e_invite_tester';

function shouldSkipMetro(): boolean {
  return (
    process.env.E2E_RELEASE_APK === 'true' ||
    process.env.E2E_SKIP_METRO === 'true' ||
    process.env.SKIP_METRO === 'true'
  );
}

async function ensureCleanFriendState(
  api: ReturnType<typeof createE2eApiClient>,
  inviterToken: string,
  inviterId: number,
  testUserToken: string,
  testUserId: number,
): Promise<void> {
  const [testUserFriends, testUserInvites, inviterInvites] = await Promise.all([
    api.listFriends(testUserToken),
    api.listFriendInvitations(testUserToken),
    api.listFriendInvitations(inviterToken),
  ]);

  if (testUserFriends.some((friend) => friend.id === inviterId)) {
    await api.removeFriend(testUserToken, inviterId);
  }

  const didDeclineFromInviter = testUserInvites.incoming.some(
    (invite) => invite.user.id === inviterId,
  );
  if (didDeclineFromInviter) {
    await api.declineFriendInvitation(testUserToken, inviterId);
  }
  const didCancelToInviter = testUserInvites.outgoing.some(
    (invite) => invite.user.id === inviterId,
  );
  if (didCancelToInviter) {
    await api.cancelFriendInvitation(testUserToken, inviterId);
  }

  if (
    !didCancelToInviter &&
    inviterInvites.incoming.some((invite) => invite.user.id === testUserId)
  ) {
    await api.declineFriendInvitation(inviterToken, testUserId);
  }
  if (
    !didDeclineFromInviter &&
    inviterInvites.outgoing.some((invite) => invite.user.id === testUserId)
  ) {
    await api.cancelFriendInvitation(inviterToken, testUserId);
  }
}

describe('FEAT-022 Profile account limits card', { concurrency: 1 }, () => {
  const api = createE2eApiClient();
  let testUserToken = '';
  let inviterToken = '';
  let testUserId = 0;
  let testUserUsername = '';
  let inviterId = 0;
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
    inviterToken = await api.loginUser(INVITER_USERNAME);
    const testUser = await api.getMe(testUserToken);
    const inviter = await api.getMe(inviterToken);
    testUserId = testUser.id;
    testUserUsername = testUser.username;
    inviterId = inviter.id;

    await ensureCleanFriendState(
      api,
      inviterToken,
      inviterId,
      testUserToken,
      testUserId,
    );
  });

  after(async () => {
    process.off('SIGINT', onTerminationSignal);
    process.off('SIGTERM', onTerminationSignal);
    try {
      if (inviterToken && testUserToken && inviterId && testUserId) {
        await ensureCleanFriendState(
          api,
          inviterToken,
          inviterId,
          testUserToken,
          testUserId,
        );
      }
    } finally {
      await emulatorHandle?.stop();
    }
  });

  it('displays pending outgoing invitation quota and refreshes on Profile focus', async () => {
    runMaestroFlow('e2e/flows/login-dev.yaml');

    try {
      const invitation = await api.sendFriendInvitation(
        testUserToken,
        INVITER_USERNAME,
      );
      assert.equal(
        invitation.status,
        'Pending',
        `Expected new outgoing invitation from ${testUserUsername} to ${INVITER_USERNAME} to be Pending`,
      );

      runMaestroFlow('e2e/flows/verify-account-limits.yaml', {
        EXPECTED_COUNT: '1 / 100',
      });

      await api.cancelFriendInvitation(testUserToken, inviterId);
      const invitationsAfterCancel = await api.listFriendInvitations(testUserToken);
      assert.equal(
        invitationsAfterCancel.outgoing.some((invite) => invite.user.id === inviterId),
        false,
        `Expected outgoing invitation to ${inviterId} to be cancelled`,
      );

      runMaestroFlow('e2e/flows/verify-account-limits.yaml', {
        EXPECTED_COUNT: '0 / 100',
      });
    } finally {
      await ensureCleanFriendState(
        api,
        inviterToken,
        inviterId,
        testUserToken,
        testUserId,
      );
    }
  });
});
