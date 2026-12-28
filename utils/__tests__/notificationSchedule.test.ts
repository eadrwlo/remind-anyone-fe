import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { describe, it } from 'node:test';

import type { NotificationSlotKey, ReminderSeverity, SchedulableReminder } from '../notificationSchedule';

const require = createRequire(import.meta.url);
const {
  FIFTEEN_MINUTES_MS,
  FIVE_MINUTES_MS,
  HIGH_REMINDER_SLOTS,
  LOW_REMINDER_FALLBACK_SLOTS,
  MEDIUM_REMINDER_SLOTS,
  ONE_DAY_MS,
  ONE_HOUR_MS,
  ONE_MINUTE_MS,
  OVERDUE_FIVE_MINUTES_SLOT,
  SIX_HOURS_MS,
  TEN_MINUTES_MS,
  THIRTY_MINUTES_MS,
  TWELVE_HOURS_MS,
  computeReminderTriggerDate,
  computeReminderTriggerDates,
  computeSchedulableReminderSlots,
  getPriorityLevelGuides,
  getReminderNotificationId,
  getReminderSlotNotificationId,
  isReminderNotificationForId,
  isReminderNotificationId,
} = require('../notificationSchedule.ts') as typeof import('../notificationSchedule');

const NOW = new Date('2026-12-20T12:00:00.000Z');
const NOW_MS = NOW.getTime();

function isoOffset(offsetMs: number): string {
  return new Date(NOW_MS + offsetMs).toISOString();
}

const EXPECTED_OFFSETS: Record<NotificationSlotKey, number> = {
  '24h': ONE_DAY_MS,
  '12h': TWELVE_HOURS_MS,
  '6h': SIX_HOURS_MS,
  '1h': ONE_HOUR_MS,
  '30m': THIRTY_MINUTES_MS,
  '15m': FIFTEEN_MINUTES_MS,
  '10m': TEN_MINUTES_MS,
  '5m': FIVE_MINUTES_MS,
  '1m': ONE_MINUTE_MS,
  '0m': 0,
  overdue5m: -FIVE_MINUTES_MS,
};

describe('FEAT-006 backward compatibility', () => {
  it('preserves computeReminderTriggerDate across all baseline boundary cases', () => {
    const cases: Array<{ label: string; dueIso: string; expectedMs: number | null }> = [
      { label: '48h', dueIso: isoOffset(48 * ONE_HOUR_MS), expectedMs: NOW_MS + 24 * ONE_HOUR_MS },
      {
        label: '24h 1m',
        dueIso: isoOffset(ONE_DAY_MS + ONE_MINUTE_MS),
        expectedMs: NOW_MS + ONE_MINUTE_MS,
      },
      { label: '24h exact', dueIso: isoOffset(ONE_DAY_MS), expectedMs: NOW_MS + 23 * ONE_HOUR_MS },
      { label: '5h', dueIso: isoOffset(5 * ONE_HOUR_MS), expectedMs: NOW_MS + 4 * ONE_HOUR_MS },
      {
        label: '1h 1m',
        dueIso: isoOffset(ONE_HOUR_MS + ONE_MINUTE_MS),
        expectedMs: NOW_MS + ONE_MINUTE_MS,
      },
      { label: '1h exact', dueIso: isoOffset(ONE_HOUR_MS), expectedMs: NOW_MS + ONE_HOUR_MS },
      { label: '30m', dueIso: isoOffset(30 * ONE_MINUTE_MS), expectedMs: NOW_MS + 30 * ONE_MINUTE_MS },
      { label: '0m', dueIso: isoOffset(0), expectedMs: null },
      { label: '-5m', dueIso: isoOffset(-5 * ONE_MINUTE_MS), expectedMs: null },
      { label: 'not-a-date', dueIso: 'not-a-date', expectedMs: null },
    ];

    for (const testCase of cases) {
      const actual = computeReminderTriggerDate(testCase.dueIso, NOW);
      assert.equal(
        actual ? actual.getTime() : null,
        testCase.expectedMs,
        `computeReminderTriggerDate mismatch for ${testCase.label}`,
      );
    }

    assert.equal(computeReminderTriggerDate(isoOffset(ONE_HOUR_MS), new Date('invalid')), null);
  });

  it('preserves getReminderNotificationId and isReminderNotificationId', () => {
    assert.equal(getReminderNotificationId(42), 'reminder-42');
    assert.equal(isReminderNotificationId('reminder-42'), true);
    assert.equal(isReminderNotificationId('reminder-42-15m'), true);
    assert.equal(isReminderNotificationId('other-42'), false);
  });
});

describe('computeReminderTriggerDates severity truth table', () => {
  const truthTable: Array<{
    label: string;
    dueIso: string;
    expected: Record<ReminderSeverity, NotificationSlotKey[]>;
  }> = [
    {
      label: '48h',
      dueIso: isoOffset(48 * ONE_HOUR_MS),
      expected: {
        Low: ['24h', 'overdue5m'],
        Medium: ['24h', '6h', '1h', '15m', '0m', 'overdue5m'],
        High: ['24h', '12h', '1h', '30m', '10m', '5m', '1m', '0m', 'overdue5m'],
      },
    },
    {
      label: '24h (exact)',
      dueIso: isoOffset(ONE_DAY_MS),
      expected: {
        Low: ['1h', 'overdue5m'],
        Medium: ['6h', '1h', '15m', '0m', 'overdue5m'],
        High: ['12h', '1h', '30m', '10m', '5m', '1m', '0m', 'overdue5m'],
      },
    },
    {
      label: '18h',
      dueIso: isoOffset(18 * ONE_HOUR_MS),
      expected: {
        Low: ['1h', 'overdue5m'],
        Medium: ['6h', '1h', '15m', '0m', 'overdue5m'],
        High: ['12h', '1h', '30m', '10m', '5m', '1m', '0m', 'overdue5m'],
      },
    },
    {
      label: '8h',
      dueIso: isoOffset(8 * ONE_HOUR_MS),
      expected: {
        Low: ['1h', 'overdue5m'],
        Medium: ['6h', '1h', '15m', '0m', 'overdue5m'],
        High: ['1h', '30m', '10m', '5m', '1m', '0m', 'overdue5m'],
      },
    },
    {
      label: '2h',
      dueIso: isoOffset(2 * ONE_HOUR_MS),
      expected: {
        Low: ['1h', 'overdue5m'],
        Medium: ['1h', '15m', '0m', 'overdue5m'],
        High: ['1h', '30m', '10m', '5m', '1m', '0m', 'overdue5m'],
      },
    },
    {
      label: '1h (exact)',
      dueIso: isoOffset(ONE_HOUR_MS),
      expected: {
        Low: ['0m', 'overdue5m'],
        Medium: ['15m', '0m', 'overdue5m'],
        High: ['30m', '10m', '5m', '1m', '0m', 'overdue5m'],
      },
    },
    {
      label: '20m',
      dueIso: isoOffset(20 * ONE_MINUTE_MS),
      expected: {
        Low: ['0m', 'overdue5m'],
        Medium: ['15m', '0m', 'overdue5m'],
        High: ['10m', '5m', '1m', '0m', 'overdue5m'],
      },
    },
    {
      label: '7m',
      dueIso: isoOffset(7 * ONE_MINUTE_MS),
      expected: {
        Low: ['0m', 'overdue5m'],
        Medium: ['0m', 'overdue5m'],
        High: ['5m', '1m', '0m', 'overdue5m'],
      },
    },
    {
      label: '2m',
      dueIso: isoOffset(2 * ONE_MINUTE_MS),
      expected: {
        Low: ['0m', 'overdue5m'],
        Medium: ['0m', 'overdue5m'],
        High: ['1m', '0m', 'overdue5m'],
      },
    },
    {
      label: '30s',
      dueIso: isoOffset(30 * 1000),
      expected: {
        Low: ['0m', 'overdue5m'],
        Medium: ['0m', 'overdue5m'],
        High: ['0m', 'overdue5m'],
      },
    },
    {
      label: '0m (exact)',
      dueIso: isoOffset(0),
      expected: {
        Low: ['overdue5m'],
        Medium: ['overdue5m'],
        High: ['overdue5m'],
      },
    },
    {
      label: '-2m (overdue grace window)',
      dueIso: isoOffset(-2 * ONE_MINUTE_MS),
      expected: {
        Low: ['overdue5m'],
        Medium: ['overdue5m'],
        High: ['overdue5m'],
      },
    },
    {
      label: '-5m (past)',
      dueIso: isoOffset(-FIVE_MINUTES_MS),
      expected: {
        Low: [],
        Medium: [],
        High: [],
      },
    },
    {
      label: 'not-a-date',
      dueIso: 'not-a-date',
      expected: {
        Low: [],
        Medium: [],
        High: [],
      },
    },
  ];

  const severities: ReminderSeverity[] = ['Low', 'Medium', 'High'];

  for (const row of truthTable) {
    for (const severity of severities) {
      it(`matches ${row.label} for ${severity}`, () => {
        const slots = computeReminderTriggerDates(row.dueIso, severity, NOW);
        const expectedKeys = row.expected[severity];
        assert.deepEqual(
          slots.map((slot) => slot.slotKey),
          expectedKeys,
        );

        const dueMs = new Date(row.dueIso).getTime();
        for (let i = 0; i < slots.length; i += 1) {
          const slot = slots[i];
          const expectedOffset = EXPECTED_OFFSETS[slot.slotKey];
          assert.equal(slot.offsetMs, expectedOffset);
          assert.equal(slot.triggerDate.getTime(), dueMs - expectedOffset);
          assert.ok(slot.triggerDate.getTime() > NOW_MS);
          if (i > 0) {
            assert.ok(slot.triggerDate.getTime() > slots[i - 1].triggerDate.getTime());
          }
        }
      });
    }
  }

  it('handles exact interior slot boundaries and +1ms offsets accurately', () => {
    assert.deepEqual(OVERDUE_FIVE_MINUTES_SLOT, {
      slotKey: 'overdue5m',
      offsetMs: -FIVE_MINUTES_MS,
    });

    const mediumAt6h = computeReminderTriggerDates(isoOffset(SIX_HOURS_MS), 'Medium', NOW);
    assert.deepEqual(
      mediumAt6h.map((s) => s.slotKey),
      ['1h', '15m', '0m', 'overdue5m'],
    );
    const mediumPast6h = computeReminderTriggerDates(isoOffset(SIX_HOURS_MS + 1), 'Medium', NOW);
    assert.deepEqual(
      mediumPast6h.map((s) => s.slotKey),
      ['6h', '1h', '15m', '0m', 'overdue5m'],
    );

    const mediumAt15m = computeReminderTriggerDates(isoOffset(FIFTEEN_MINUTES_MS), 'Medium', NOW);
    assert.deepEqual(
      mediumAt15m.map((s) => s.slotKey),
      ['0m', 'overdue5m'],
    );
    const mediumPast15m = computeReminderTriggerDates(isoOffset(FIFTEEN_MINUTES_MS + 1), 'Medium', NOW);
    assert.deepEqual(
      mediumPast15m.map((s) => s.slotKey),
      ['15m', '0m', 'overdue5m'],
    );

    const highBoundaryCases: Array<{
      offsetMs: number;
      exactKeys: NotificationSlotKey[];
      plusOneMsKeys: NotificationSlotKey[];
    }> = [
      {
        offsetMs: TWELVE_HOURS_MS,
        exactKeys: ['1h', '30m', '10m', '5m', '1m', '0m', 'overdue5m'],
        plusOneMsKeys: ['12h', '1h', '30m', '10m', '5m', '1m', '0m', 'overdue5m'],
      },
      {
        offsetMs: THIRTY_MINUTES_MS,
        exactKeys: ['10m', '5m', '1m', '0m', 'overdue5m'],
        plusOneMsKeys: ['30m', '10m', '5m', '1m', '0m', 'overdue5m'],
      },
      {
        offsetMs: TEN_MINUTES_MS,
        exactKeys: ['5m', '1m', '0m', 'overdue5m'],
        plusOneMsKeys: ['10m', '5m', '1m', '0m', 'overdue5m'],
      },
      {
        offsetMs: FIVE_MINUTES_MS,
        exactKeys: ['1m', '0m', 'overdue5m'],
        plusOneMsKeys: ['5m', '1m', '0m', 'overdue5m'],
      },
      {
        offsetMs: ONE_MINUTE_MS,
        exactKeys: ['0m', 'overdue5m'],
        plusOneMsKeys: ['1m', '0m', 'overdue5m'],
      },
    ];

    for (const boundary of highBoundaryCases) {
      assert.deepEqual(
        computeReminderTriggerDates(isoOffset(boundary.offsetMs), 'High', NOW).map((s) => s.slotKey),
        boundary.exactKeys,
      );
      assert.deepEqual(
        computeReminderTriggerDates(isoOffset(boundary.offsetMs + 1), 'High', NOW).map((s) => s.slotKey),
        boundary.plusOneMsKeys,
      );
    }
  });

  it('handles overdue +2m and +5m boundary relative to due_date', () => {
    const dueIso = NOW.toISOString();
    const plus2m = new Date(NOW_MS + 2 * ONE_MINUTE_MS);
    const plus5m = new Date(NOW_MS + FIVE_MINUTES_MS);
    const plus5mMinus1ms = new Date(NOW_MS + FIVE_MINUTES_MS - 1);

    for (const severity of severities) {
      const slotsAt2m = computeReminderTriggerDates(dueIso, severity, plus2m);
      assert.deepEqual(
        slotsAt2m.map((s) => s.slotKey),
        ['overdue5m'],
      );
      assert.equal(slotsAt2m[0].triggerDate.getTime(), NOW_MS + FIVE_MINUTES_MS);

      const slotsJustBefore5m = computeReminderTriggerDates(dueIso, severity, plus5mMinus1ms);
      assert.deepEqual(
        slotsJustBefore5m.map((s) => s.slotKey),
        ['overdue5m'],
      );

      assert.deepEqual(computeReminderTriggerDates(dueIso, severity, plus5m), []);
    }
  });

  it('returns empty array for invalid now date across all severities', () => {
    const invalidNow = new Date('invalid');
    for (const severity of severities) {
      assert.deepEqual(computeReminderTriggerDates(isoOffset(ONE_DAY_MS), severity, invalidNow), []);
    }
  });
});

describe('slot identifiers and collision-free matching', () => {
  it('formats deterministic slot notification identifiers', () => {
    assert.equal(getReminderSlotNotificationId(42, '15m'), 'reminder-42-15m');
    assert.equal(getReminderSlotNotificationId(1, '0m'), 'reminder-1-0m');
    assert.equal(getReminderSlotNotificationId(42, 'overdue5m'), 'reminder-42-overdue5m');
  });

  it('matches legacy and multi-slot IDs without prefix collisions', () => {
    assert.equal(isReminderNotificationForId('reminder-1', 1), true);
    assert.equal(isReminderNotificationForId('reminder-1-10m', 1), true);
    assert.equal(isReminderNotificationForId('reminder-1-overdue5m', 1), true);
    assert.equal(isReminderNotificationForId('reminder-10', 1), false);
    assert.equal(isReminderNotificationForId('reminder-10-10m', 1), false);

    assert.equal(isReminderNotificationForId('reminder-4', 4), true);
    assert.equal(isReminderNotificationForId('reminder-4-1h', 4), true);
    assert.equal(isReminderNotificationForId('reminder-42', 4), false);
    assert.equal(isReminderNotificationForId('reminder-42-1h', 4), false);
    assert.equal(isReminderNotificationForId('other-4-1h', 4), false);
  });
});

describe('EN and PL notifications i18n parity', () => {
  it('defines matching non-empty notifications keys in en.json and pl.json', () => {
    const rootDir = path.resolve(import.meta.dirname, '..', '..');
    const enJson = JSON.parse(fs.readFileSync(path.join(rootDir, 'i18n', 'en.json'), 'utf8')) as {
      notifications?: Record<string, unknown>;
    };
    const plJson = JSON.parse(fs.readFileSync(path.join(rootDir, 'i18n', 'pl.json'), 'utf8')) as {
      notifications?: Record<string, unknown>;
    };

    const expectedKeys = [
      'channelName',
      'channelNameMedium',
      'channelNameHigh',
      'channelNameStatusUpdates',
      'statusChipInProgress',
      'statusChipDone',
      'localTitle',
      'localBodyDue',
      'newReminderTitle',
      'newReminderTitleFallback',
      'overdueTitle',
      'overdueBody',
      'nudgeTitle',
      'nudgeTitleFallback',
      'testAlertTitle',
      'testAlertBody',
    ];

    assert.ok(enJson.notifications);
    assert.ok(plJson.notifications);
    assert.deepEqual(Object.keys(enJson.notifications).sort(), [...expectedKeys].sort());
    assert.deepEqual(Object.keys(plJson.notifications).sort(), [...expectedKeys].sort());

    for (const key of expectedKeys) {
      assert.equal(typeof enJson.notifications[key], 'string');
      assert.ok((enJson.notifications[key] as string).trim().length > 0);
      assert.equal(typeof plJson.notifications[key], 'string');
      assert.ok((plJson.notifications[key] as string).trim().length > 0);
    }
  });
});

describe('FEAT-021 priority level guides & i18n parity', () => {
  it('derives Low, Medium, and High guide slots directly from scheduling constants', () => {
    const guides = getPriorityLevelGuides();
    assert.deepEqual(guides, [
      {
        severity: 'Low',
        slotKeys: LOW_REMINDER_FALLBACK_SLOTS,
        isSingleFallback: true,
      },
      {
        severity: 'Medium',
        slotKeys: MEDIUM_REMINDER_SLOTS.map((s) => s.slotKey),
        isSingleFallback: false,
      },
      {
        severity: 'High',
        slotKeys: HIGH_REMINDER_SLOTS.map((s) => s.slotKey),
        isSingleFallback: false,
      },
    ]);
  });

  it('defines matching non-empty profile.priority* keys in en.json and pl.json', () => {
    const rootDir = path.resolve(import.meta.dirname, '..', '..');
    const enJson = JSON.parse(fs.readFileSync(path.join(rootDir, 'i18n', 'en.json'), 'utf8')) as {
      profile?: Record<string, unknown>;
    };
    const plJson = JSON.parse(fs.readFileSync(path.join(rootDir, 'i18n', 'pl.json'), 'utf8')) as {
      profile?: Record<string, unknown>;
    };

    const expectedPriorityKeys = [
      'priorityGuideTitle',
      'priorityGuideSubtitle',
      'priorityLowTitle',
      'priorityLowDesc',
      'priorityMediumTitle',
      'priorityMediumDesc',
      'priorityHighTitle',
      'priorityHighDesc',
      'prioritySlotDue',
      'prioritySlotOverdue5m',
    ];

    assert.ok(enJson.profile);
    assert.ok(plJson.profile);

    const enPriorityKeys = Object.keys(enJson.profile).filter((k) => k.startsWith('priority')).sort();
    const plPriorityKeys = Object.keys(plJson.profile).filter((k) => k.startsWith('priority')).sort();
    assert.deepEqual(enPriorityKeys, [...expectedPriorityKeys].sort());
    assert.deepEqual(plPriorityKeys, [...expectedPriorityKeys].sort());

    for (const key of expectedPriorityKeys) {
      assert.equal(typeof enJson.profile[key], 'string');
      assert.ok((enJson.profile[key] as string).trim().length > 0);
      assert.equal(typeof plJson.profile[key], 'string');
      assert.ok((plJson.profile[key] as string).trim().length > 0);
    }
  });
});

describe('FEAT-013 Track 1 notification reliability i18n parity', () => {
  it('defines matching non-empty reliability, battery, exactAlarm, and testAlert keys in en.json and pl.json', () => {
    const rootDir = path.resolve(import.meta.dirname, '..', '..');
    const enJson = JSON.parse(fs.readFileSync(path.join(rootDir, 'i18n', 'en.json'), 'utf8')) as {
      profile?: Record<string, unknown>;
      notifications?: Record<string, unknown>;
    };
    const plJson = JSON.parse(fs.readFileSync(path.join(rootDir, 'i18n', 'pl.json'), 'utf8')) as {
      profile?: Record<string, unknown>;
      notifications?: Record<string, unknown>;
    };

    const expectedProfileKeys = [
      'exactAlarmTitle',
      'exactAlarmDescription',
      'exactAlarmAction',
      'exactAlarmNotNow',
      'exactAlarmEnabled',
      'exactAlarmDisabled',
      'reliabilityTitle',
      'reliabilityDescription',
      'notificationsLabel',
      'batteryOptimizationTitle',
      'batteryOptimizationDescription',
      'batteryOptimizationAction',
      'batteryUnrestricted',
      'batteryOptimized',
      'testAlertAction',
      'testAlertScheduled',
      'testAlertPermissionDenied',
    ];
    const expectedNotificationKeys = ['testAlertTitle', 'testAlertBody'];

    assert.ok(enJson.profile);
    assert.ok(plJson.profile);
    assert.ok(enJson.notifications);
    assert.ok(plJson.notifications);

    for (const key of expectedProfileKeys) {
      assert.equal(typeof enJson.profile[key], 'string', `Missing en profile.${key}`);
      assert.ok((enJson.profile[key] as string).trim().length > 0);
      assert.equal(typeof plJson.profile[key], 'string', `Missing pl profile.${key}`);
      assert.ok((plJson.profile[key] as string).trim().length > 0);
    }

    for (const key of expectedNotificationKeys) {
      assert.equal(typeof enJson.notifications[key], 'string', `Missing en notifications.${key}`);
      assert.ok((enJson.notifications[key] as string).trim().length > 0);
      assert.equal(typeof plJson.notifications[key], 'string', `Missing pl notifications.${key}`);
      assert.ok((plJson.notifications[key] as string).trim().length > 0);
    }
  });
});

describe('FEAT-025 InProgress scheduling and i18n parity', () => {
  it('keeps normal notification slots for InProgress reminders and clears them for Completed', () => {
    const dueIso = isoOffset(48 * ONE_HOUR_MS);
    const createdReminder: SchedulableReminder = {
      id: 101,
      title: 'Take medication',
      due_date: dueIso,
      severity: 'Medium',
      status: 'Created',
      creator_id: 1,
      recipient_id: 2,
    };
    const inProgressReminder: SchedulableReminder = {
      ...createdReminder,
      status: 'InProgress',
    };
    const completedReminder: SchedulableReminder = {
      ...createdReminder,
      status: 'Completed',
    };

    const expectedSlots = computeReminderTriggerDates(dueIso, 'Medium', NOW);
    assert.deepEqual(
      computeSchedulableReminderSlots(createdReminder, NOW),
      expectedSlots,
    );
    assert.deepEqual(
      computeSchedulableReminderSlots(inProgressReminder, NOW),
      expectedSlots,
    );
    assert.deepEqual(
      computeSchedulableReminderSlots(inProgressReminder, NOW).map((slot) => slot.slotKey),
      ['24h', '6h', '1h', '15m', '0m', 'overdue5m'],
    );
    assert.deepEqual(computeSchedulableReminderSlots(completedReminder, NOW), []);
  });

  it('defines matching non-empty reminders.markInProgress and reminders.statusInProgress keys in en.json and pl.json', () => {
    const rootDir = path.resolve(import.meta.dirname, '..', '..');
    const enJson = JSON.parse(fs.readFileSync(path.join(rootDir, 'i18n', 'en.json'), 'utf8')) as {
      reminders?: Record<string, unknown>;
    };
    const plJson = JSON.parse(fs.readFileSync(path.join(rootDir, 'i18n', 'pl.json'), 'utf8')) as {
      reminders?: Record<string, unknown>;
    };

    const expectedReminderKeys = ['markInProgress', 'statusInProgress'];

    assert.ok(enJson.reminders);
    assert.ok(plJson.reminders);

    for (const key of expectedReminderKeys) {
      assert.equal(typeof enJson.reminders[key], 'string', `Missing en reminders.${key}`);
      assert.ok((enJson.reminders[key] as string).trim().length > 0);
      assert.equal(typeof plJson.reminders[key], 'string', `Missing pl reminders.${key}`);
      assert.ok((plJson.reminders[key] as string).trim().length > 0);
    }
  });
});
