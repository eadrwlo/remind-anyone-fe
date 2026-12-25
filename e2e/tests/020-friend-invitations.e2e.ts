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

  if (testUserInvites.incoming.some((invite) => invite.user.id === inviterId)) {
    await api.declineFriendInvitation(testUserToken, inviterId);
  }
  if (testUserInvites.outgoing.some((invite) => invite.user.id === inviterId)) {
    await api.cancelFriendInvitation(testUserToken, inviterId);
  }

  if (inviterInvites.incoming.some((invite) => invite.user.id === testUserId)) {
    await api.declineFriendInvitation(inviterToken, testUserId);
  }
  if (inviterInvites.outgoing.some((invite) => invite.user.id === testUserId)) {
    await api.cancelFriendInvitation(inviterToken, testUserId);
  }
}

describe('FEAT-020 Friend invitations and removal', { concurrency: 1 }, () => {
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

  it('accepts incoming friend invitation and removes the friend', async () => {
    runMaestroFlow('e2e/flows/login-dev.yaml');

    try {
      const invitation = await api.sendFriendInvitation(
        inviterToken,
        testUserUsername,
      );
      assert.equal(
        invitation.status,
        'Pending',
        `Expected new invitation from ${INVITER_USERNAME} to ${testUserUsername} to be Pending`,
      );

      runMaestroFlow('e2e/flows/verify-friend-invitations.yaml', {
        INVITER_ID: String(inviterId),
      });

      const [friendsAfter, invitationsAfter] = await Promise.all([
        api.listFriends(testUserToken),
        api.listFriendInvitations(testUserToken),
      ]);

      assert.equal(
        friendsAfter.some((friend) => friend.id === inviterId),
        false,
        `Expected friend ${inviterId} to be removed from /friends/`,
      );
      assert.equal(
        invitationsAfter.incoming.some((invite) => invite.user.id === inviterId),
        false,
        `Expected no remaining incoming invitation from ${inviterId}`,
      );
      assert.equal(
        invitationsAfter.outgoing.some((invite) => invite.user.id === inviterId),
        false,
        `Expected no remaining outgoing invitation to ${inviterId}`,
      );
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

  it('shows total pending count on Invitations toggle when only sent invitation exists', async () => {
    pmClear();
    pmGrant(POST_NOTIFICATIONS);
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

      runMaestroFlow('e2e/flows/verify-sent-invitation-count.yaml', {
        RECIPIENT_ID: String(inviterId),
      });

      const invitationsAfter = await api.listFriendInvitations(testUserToken);
      assert.equal(
        invitationsAfter.incoming.length,
        0,
        `Expected no incoming invitations, found ${invitationsAfter.incoming.length}`,
      );
      assert.equal(
        invitationsAfter.outgoing.length,
        0,
        `Expected outgoing invitations to be empty after cancelling, found ${invitationsAfter.outgoing.length}`,
      );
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
