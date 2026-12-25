import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { describe, it } from 'node:test';

const require = createRequire(import.meta.url);
const {
  REMIND_COOLDOWN_MS,
  formatReminderDueDate,
  getReRemindState,
  partitionRemindersByStatus,
} = require('../reminderFormatting.ts') as typeof import('../reminderFormatting');

const ONE_MINUTE_MS = 60 * 1000;

function mockTranslate(key: string, options?: Record<string, unknown>): string {
  if (options && 'count' in options) {
    return `${key}:${String(options.count)}`;
  }
  return key;
}

describe('formatReminderDueDate', () => {
  it('returns raw input and isOverdue=false for invalid dates', () => {
    const nowMs = new Date(2026, 11, 20, 12, 0, 0).getTime();
    assert.deepEqual(formatReminderDueDate('not-a-date', nowMs, mockTranslate), {
      label: 'not-a-date',
      isOverdue: false,
    });
  });

  it('formats overdue minutes, clamping sub-minute differences to 1', () => {
    const now = new Date(2026, 11, 20, 12, 30, 0);
    const nowMs = now.getTime();

    const twentySecondsAgo = new Date(nowMs - 20 * 1000).toISOString();
    assert.deepEqual(formatReminderDueDate(twentySecondsAgo, nowMs, mockTranslate), {
      label: 'reminders.overdue • reminders.agoMinutes:1',
      isOverdue: true,
    });

    const fortyFiveMinutesAgo = new Date(nowMs - 45 * ONE_MINUTE_MS).toISOString();
    assert.deepEqual(formatReminderDueDate(fortyFiveMinutesAgo, nowMs, mockTranslate), {
      label: 'reminders.overdue • reminders.agoMinutes:45',
      isOverdue: true,
    });
  });

  it('formats overdue hours when between 60 minutes and 24 hours past due', () => {
    const nowMs = new Date(2026, 11, 20, 18, 0, 0).getTime();

    const oneHourAgo = new Date(nowMs - 60 * ONE_MINUTE_MS).toISOString();
    assert.deepEqual(formatReminderDueDate(oneHourAgo, nowMs, mockTranslate), {
      label: 'reminders.overdue • reminders.agoHours:1',
      isOverdue: true,
    });

    const fiveHoursThirtyAgo = new Date(nowMs - (5 * 60 + 30) * ONE_MINUTE_MS).toISOString();
    assert.deepEqual(formatReminderDueDate(fiveHoursThirtyAgo, nowMs, mockTranslate), {
      label: 'reminders.overdue • reminders.agoHours:5',
      isOverdue: true,
    });
  });

  it('formats overdue days when 24 hours or more past due', () => {
    const nowMs = new Date(2026, 11, 20, 18, 0, 0).getTime();

    const oneDayAgo = new Date(nowMs - 24 * 60 * ONE_MINUTE_MS).toISOString();
    assert.deepEqual(formatReminderDueDate(oneDayAgo, nowMs, mockTranslate), {
      label: 'reminders.overdue • reminders.agoDays:1',
      isOverdue: true,
    });

    const threeDaysAgo = new Date(nowMs - (3 * 24 * 60 + 45) * ONE_MINUTE_MS).toISOString();
    assert.deepEqual(formatReminderDueDate(threeDaysAgo, nowMs, mockTranslate), {
      label: 'reminders.overdue • reminders.agoDays:3',
      isOverdue: true,
    });
  });

  it('formats reminders due later today with HH:mm', () => {
    const nowMs = new Date(2026, 11, 20, 9, 5, 0).getTime();
    const laterToday = new Date(2026, 11, 20, 18, 7, 0);

    assert.deepEqual(formatReminderDueDate(laterToday.toISOString(), nowMs, mockTranslate), {
      label: 'reminders.today, 18:07',
      isOverdue: false,
    });

    const exactNow = new Date(nowMs);
    assert.deepEqual(formatReminderDueDate(exactNow.toISOString(), nowMs, mockTranslate), {
      label: 'reminders.today, 09:05',
      isOverdue: false,
    });
  });

  it('formats reminders due tomorrow including across year boundary', () => {
    const nowMs = new Date(2026, 11, 31, 22, 0, 0).getTime();
    const tomorrow = new Date(2027, 0, 1, 8, 4, 0);

    assert.deepEqual(formatReminderDueDate(tomorrow.toISOString(), nowMs, mockTranslate), {
      label: 'reminders.tomorrow, 08:04',
      isOverdue: false,
    });
  });

  it('formats future dates beyond tomorrow with localized short month/day and HH:mm', () => {
    const nowMs = new Date(2026, 11, 20, 10, 0, 0).getTime();
    const future = new Date(2026, 11, 25, 14, 30, 0);
    const expectedDateStr = future.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

    assert.deepEqual(formatReminderDueDate(future.toISOString(), nowMs, mockTranslate, 'en-US'), {
      label: `${expectedDateStr}, 14:30`,
      isOverdue: false,
    });
  });
});

describe('getReRemindState', () => {
  it('returns non-cooldown zero state for null, undefined, empty, or invalid timestamps', () => {
    const nowMs = new Date(2026, 11, 20, 12, 0, 0).getTime();

    assert.deepEqual(getReRemindState(null, nowMs), {
      inCooldown: false,
      elapsedMinutes: 0,
      remainingMs: 0,
    });
    assert.deepEqual(getReRemindState(undefined, nowMs), {
      inCooldown: false,
      elapsedMinutes: 0,
      remainingMs: 0,
    });
    assert.deepEqual(getReRemindState('', nowMs), {
      inCooldown: false,
      elapsedMinutes: 0,
      remainingMs: 0,
    });
    assert.deepEqual(getReRemindState('invalid-timestamp', nowMs), {
      inCooldown: false,
      elapsedMinutes: 0,
      remainingMs: 0,
    });
  });

  it('reports active cooldown when just reminded or 3 minutes ago', () => {
    const nowMs = new Date(2026, 11, 20, 12, 0, 0).getTime();

    const justNow = new Date(nowMs).toISOString();
    assert.deepEqual(getReRemindState(justNow, nowMs), {
      inCooldown: true,
      elapsedMinutes: 0,
      remainingMs: REMIND_COOLDOWN_MS,
    });

    const threeMinutesAgo = new Date(nowMs - 3 * ONE_MINUTE_MS).toISOString();
    assert.deepEqual(getReRemindState(threeMinutesAgo, nowMs), {
      inCooldown: true,
      elapsedMinutes: 3,
      remainingMs: 2 * ONE_MINUTE_MS,
    });
  });

  it('reports expired cooldown once 5 minutes have elapsed', () => {
    const nowMs = new Date(2026, 11, 20, 12, 10, 0).getTime();

    const fiveMinutesAgo = new Date(nowMs - REMIND_COOLDOWN_MS).toISOString();
    assert.deepEqual(getReRemindState(fiveMinutesAgo, nowMs), {
      inCooldown: false,
      elapsedMinutes: 5,
      remainingMs: 0,
    });

    const eightMinutesAgo = new Date(nowMs - 8 * ONE_MINUTE_MS).toISOString();
    assert.deepEqual(getReRemindState(eightMinutesAgo, nowMs), {
      inCooldown: false,
      elapsedMinutes: 8,
      remainingMs: 0,
    });
  });
});

describe('partitionRemindersByStatus', () => {
  it('partitions reminders into active and completed while preserving order', () => {
    const reminders = [
      { id: 1, status: 'Created' },
      { id: 2, status: 'Completed' },
      { id: 3, status: 'Pending' },
      { id: 4, status: 'Completed' },
      { id: 5, status: 'Created' },
    ];

    assert.deepEqual(partitionRemindersByStatus(reminders), {
      active: [
        { id: 1, status: 'Created' },
        { id: 3, status: 'Pending' },
        { id: 5, status: 'Created' },
      ],
      completed: [
        { id: 2, status: 'Completed' },
        { id: 4, status: 'Completed' },
      ],
    });
  });

  it('handles empty arrays', () => {
    assert.deepEqual(partitionRemindersByStatus([]), {
      active: [],
      completed: [],
    });
  });
});
