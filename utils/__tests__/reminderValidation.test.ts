import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { describe, it } from 'node:test';

const require = createRequire(import.meta.url);
const { isDueDateInFuture } = require('../reminderValidation.ts') as typeof import('../reminderValidation');

const ONE_MINUTE_MS = 60 * 1000;
const ONE_DAY_MS = 24 * 60 * ONE_MINUTE_MS;
const NOW = new Date('2026-12-20T12:00:00.000Z');
const NOW_MS = NOW.getTime();

describe('isDueDateInFuture', () => {
  it('returns false for past dates', () => {
    assert.equal(isDueDateInFuture(new Date(NOW_MS - ONE_DAY_MS), NOW), false);
    assert.equal(isDueDateInFuture(new Date(NOW_MS - ONE_MINUTE_MS), NOW), false);
    assert.equal(isDueDateInFuture(new Date(NOW_MS - 1), NOW), false);
  });

  it('returns false when dueDate equals now', () => {
    assert.equal(isDueDateInFuture(new Date(NOW_MS), NOW), false);
  });

  it('returns true for future dates', () => {
    assert.equal(isDueDateInFuture(new Date(NOW_MS + 1), NOW), true);
    assert.equal(isDueDateInFuture(new Date(NOW_MS + ONE_MINUTE_MS), NOW), true);
    assert.equal(isDueDateInFuture(new Date(NOW_MS + ONE_DAY_MS), NOW), true);
  });

  it('returns false for invalid Date values', () => {
    assert.equal(isDueDateInFuture(new Date('invalid'), NOW), false);
    assert.equal(isDueDateInFuture(new Date(NOW_MS + ONE_MINUTE_MS), new Date('invalid')), false);
  });
});

describe('EN and PL createReminder.alertPastDate i18n parity', () => {
  it('defines non-empty createReminder.alertPastDate in both en.json and pl.json', () => {
    const rootDir = path.resolve(import.meta.dirname, '..', '..');
    const enJson = JSON.parse(fs.readFileSync(path.join(rootDir, 'i18n', 'en.json'), 'utf8')) as {
      createReminder?: Record<string, unknown>;
    };
    const plJson = JSON.parse(fs.readFileSync(path.join(rootDir, 'i18n', 'pl.json'), 'utf8')) as {
      createReminder?: Record<string, unknown>;
    };

    assert.equal(typeof enJson.createReminder?.alertPastDate, 'string');
    assert.ok((enJson.createReminder?.alertPastDate as string).trim().length > 0);
    assert.equal(typeof plJson.createReminder?.alertPastDate, 'string');
    assert.ok((plJson.createReminder?.alertPastDate as string).trim().length > 0);
  });
});
