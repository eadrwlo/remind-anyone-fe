import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { beforeEach, describe, it } from 'node:test';

const require = createRequire(import.meta.url);
const {
  emitPendingInviteCount,
  getFriendTabBadge,
  getPendingInviteCount,
  onPendingInviteCount,
} = require('../friendEvents.ts') as typeof import('../friendEvents');

function loadFriendsTranslations(locale: 'en' | 'pl'): Record<string, string> {
  const filePath = path.resolve(import.meta.dirname, `../../i18n/${locale}.json`);
  const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8')) as {
    friends: Record<string, string>;
  };
  return parsed.friends;
}

describe('friendEvents', () => {
  beforeEach(() => {
    emitPendingInviteCount(0);
  });

  it('stores latest count, notifies subscribers, and stops notifying after unsubscribe', () => {
    const received: number[] = [];
    const unsubscribe = onPendingInviteCount((count) => {
      received.push(count);
    });

    try {
      emitPendingInviteCount(3);
      assert.equal(getPendingInviteCount(), 3);
      assert.deepEqual(received, [3]);

      emitPendingInviteCount(1);
      assert.equal(getPendingInviteCount(), 1);
      assert.deepEqual(received, [3, 1]);

      unsubscribe();

      emitPendingInviteCount(5);
      assert.equal(getPendingInviteCount(), 5);
      assert.deepEqual(received, [3, 1]);
    } finally {
      unsubscribe();
    }
  });

  it('clamps negative and non-finite counts to 0', () => {
    const received: number[] = [];
    const unsubscribe = onPendingInviteCount((count) => {
      received.push(count);
    });

    try {
      emitPendingInviteCount(-4);
      assert.equal(getPendingInviteCount(), 0);

      emitPendingInviteCount(Number.NaN);
      assert.equal(getPendingInviteCount(), 0);

      emitPendingInviteCount(Number.POSITIVE_INFINITY);
      assert.equal(getPendingInviteCount(), 0);

      emitPendingInviteCount(Number.NEGATIVE_INFINITY);
      assert.equal(getPendingInviteCount(), 0);

      assert.deepEqual(received, [0, 0, 0, 0]);
    } finally {
      unsubscribe();
    }
  });
});

describe('getFriendTabBadge', () => {
  it('returns count when positive and undefined for 0, negative, or non-finite values', () => {
    assert.equal(getFriendTabBadge(1), 1);
    assert.equal(getFriendTabBadge(7), 7);
    assert.equal(getFriendTabBadge(0), undefined);
    assert.equal(getFriendTabBadge(-2), undefined);
    assert.equal(getFriendTabBadge(Number.NaN), undefined);
    assert.equal(getFriendTabBadge(Number.POSITIVE_INFINITY), undefined);
  });
});

describe('i18n friends key parity', () => {
  it('has matching non-empty EN and PL keys and interpolation placeholders under friends.*', () => {
    const enFriends = loadFriendsTranslations('en');
    const plFriends = loadFriendsTranslations('pl');

    const enKeys = Object.keys(enFriends).sort();
    const plKeys = Object.keys(plFriends).sort();

    assert.deepEqual(plKeys, enKeys);

    const expectedKeys = [
      'accept',
      'actionError',
      'add',
      'adding',
      'alertErrorBody',
      'alertErrorTitle',
      'alertSuccessBody',
      'alertSuccessTitle',
      'cancel',
      'cancelAction',
      'decline',
      'empty',
      'friendAddedMutual',
      'incomingSection',
      'invitationSent',
      'invite',
      'inviting',
      'noInvitations',
      'pending',
      'placeholder',
      'removeConfirmAction',
      'removeConfirmBody',
      'removeConfirmTitle',
      'removeFriend',
      'sentSection',
      'tabFriends',
      'tabInvitations',
      'title',
    ];

    for (const key of expectedKeys) {
      assert.ok(enKeys.includes(key), `Missing EN key: friends.${key}`);
      assert.ok(plKeys.includes(key), `Missing PL key: friends.${key}`);
    }

    for (const key of enKeys) {
      assert.equal(typeof enFriends[key], 'string');
      assert.equal(typeof plFriends[key], 'string');
      assert.ok(enFriends[key].trim().length > 0, `Empty EN value for friends.${key}`);
      assert.ok(plFriends[key].trim().length > 0, `Empty PL value for friends.${key}`);

      const enPlaceholders = (enFriends[key].match(/\{\{[^}]+\}\}/g) ?? []).sort();
      const plPlaceholders = (plFriends[key].match(/\{\{[^}]+\}\}/g) ?? []).sort();
      assert.deepEqual(
        plPlaceholders,
        enPlaceholders,
        `Placeholder mismatch for friends.${key}`,
      );
    }
  });
});
