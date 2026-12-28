import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { describe, it } from 'node:test';

const require = createRequire(import.meta.url);
const {
  applyOffsetMinutes,
  computeDefaultDueDate,
  formatDueDateDisplay,
  mergeDatePreservingTime,
  mergeTimePreservingDate,
} = require('../dueDatePresets.ts') as typeof import('../dueDatePresets');

const createLocalDate = (
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second = 0,
  millisecond = 0,
) => new Date(year, month - 1, day, hour, minute, second, millisecond);

describe('computeDefaultDueDate', () => {
  it('adds an hour then rounds up to a five-minute boundary and clears sub-minute fields', () => {
    const now = createLocalDate(2026, 12, 28, 18, 29, 37, 123);
    const due = computeDefaultDueDate(now);

    assert.equal(due.getHours(), 19);
    assert.equal(due.getMinutes(), 30);
    assert.equal(due.getSeconds(), 0);
    assert.equal(due.getMilliseconds(), 0);
    assert.ok(due.getTime() > now.getTime());
    assert.equal(due.getMinutes() % 5, 0);
  });

  it('preserves a rounded boundary and rounds up when input has any seconds', () => {
    const exact = computeDefaultDueDate(createLocalDate(2026, 12, 28, 18, 30));
    const justAfter = computeDefaultDueDate(createLocalDate(2026, 12, 28, 18, 30, 0, 1));

    assert.equal(exact.getHours(), 19);
    assert.equal(exact.getMinutes(), 30);
    assert.equal(justAfter.getHours(), 19);
    assert.equal(justAfter.getMinutes(), 35);
  });

  it('rolls over the local calendar day', () => {
    const due = computeDefaultDueDate(createLocalDate(2026, 12, 28, 23, 40, 10));

    assert.equal(due.getDate(), 29);
    assert.equal(due.getHours(), 0);
    assert.equal(due.getMinutes(), 45);
  });

  it('keeps the result strictly future when a non-positive offset is requested', () => {
    const now = createLocalDate(2026, 12, 28, 18, 30);
    const due = computeDefaultDueDate(now, 0);

    assert.ok(due.getTime() > now.getTime());
    assert.equal(due.getMinutes() % 5, 0);
    assert.equal(due.getSeconds(), 0);
    assert.equal(due.getMilliseconds(), 0);
  });
});

describe('date/time merge helpers', () => {
  it('changes the selected date while preserving local time and clearing seconds', () => {
    const current = createLocalDate(2026, 12, 28, 18, 25, 45, 600);
    const picked = createLocalDate(2026, 12, 30, 9, 0);
    const merged = mergeDatePreservingTime(current, picked);

    assert.equal(merged.getFullYear(), 2026);
    assert.equal(merged.getMonth(), 11);
    assert.equal(merged.getDate(), 30);
    assert.equal(merged.getHours(), 18);
    assert.equal(merged.getMinutes(), 25);
    assert.equal(merged.getSeconds(), 0);
    assert.equal(merged.getMilliseconds(), 0);
    assert.equal(current.getSeconds(), 45);
  });

  it('changes the selected time while preserving the local date and clearing seconds', () => {
    const current = createLocalDate(2026, 12, 28, 18, 25, 45, 600);
    const picked = createLocalDate(2000, 1, 1, 7, 40, 10);
    const merged = mergeTimePreservingDate(current, picked);

    assert.equal(merged.getFullYear(), 2026);
    assert.equal(merged.getMonth(), 11);
    assert.equal(merged.getDate(), 28);
    assert.equal(merged.getHours(), 7);
    assert.equal(merged.getMinutes(), 40);
    assert.equal(merged.getSeconds(), 0);
    assert.equal(merged.getMilliseconds(), 0);
    assert.equal(current.getSeconds(), 45);
  });
});

describe('applyOffsetMinutes', () => {
  it('adds to a future selection and clears seconds and milliseconds', () => {
    const now = createLocalDate(2026, 12, 28, 18, 0, 25, 400);
    const current = createLocalDate(2026, 12, 28, 19, 30, 55, 700);
    const updated = applyOffsetMinutes(current, 60, now);

    assert.ok(updated);
    assert.equal(updated.getHours(), 20);
    assert.equal(updated.getMinutes(), 30);
    assert.equal(updated.getSeconds(), 0);
    assert.equal(updated.getMilliseconds(), 0);
  });

  it('uses now as the base for a positive offset when the selection is past', () => {
    const now = createLocalDate(2026, 12, 28, 18, 0, 25, 400);
    const current = createLocalDate(2026, 12, 28, 17, 0);
    const updated = applyOffsetMinutes(current, 60, now);

    assert.ok(updated);
    assert.equal(updated.getHours(), 19);
    assert.equal(updated.getMinutes(), 0);
    assert.equal(updated.getSeconds(), 0);
    assert.equal(updated.getMilliseconds(), 0);
  });

  it('rejects a negative offset that would land now or in the past', () => {
    const now = createLocalDate(2026, 12, 28, 18, 0);
    assert.equal(applyOffsetMinutes(createLocalDate(2026, 12, 28, 19, 0), -60, now), null);
    assert.equal(applyOffsetMinutes(createLocalDate(2026, 12, 28, 18, 30), -60, now), null);
  });
});

describe('formatDueDateDisplay', () => {
  it('shows localized day and time with relative hour parts', () => {
    const now = createLocalDate(2026, 12, 28, 18, 29);
    const today = formatDueDateDisplay(
      createLocalDate(2026, 12, 28, 19, 30),
      now,
      'en',
      'Today',
      'Tomorrow',
    );
    const tomorrow = formatDueDateDisplay(
      createLocalDate(2026, 12, 29, 9, 0),
      now,
      'en',
      'Today',
      'Tomorrow',
    );

    assert.equal(today.dateLabel, 'Today, 28 Dec');
    assert.equal(today.timeLabel, '19:30');
    assert.deepEqual(
      { unit: today.relativeUnit, count: today.relativeCount },
      { unit: 'hours', count: 1 },
    );
    assert.equal(tomorrow.dateLabel, 'Tomorrow, 29 Dec');
    assert.deepEqual(
      { unit: tomorrow.relativeUnit, count: tomorrow.relativeCount },
      { unit: 'hours', count: 15 },
    );
  });

  it('returns no relative label for past dates and handles minutes', () => {
    const now = createLocalDate(2026, 12, 28, 18, 0);
    const minutes = formatDueDateDisplay(
      createLocalDate(2026, 12, 28, 18, 31),
      now,
      'en',
      'Today',
      'Tomorrow',
    );
    const past = formatDueDateDisplay(
      createLocalDate(2026, 12, 28, 17, 59),
      now,
      'en',
      'Today',
      'Tomorrow',
    );

    assert.equal(minutes.relativeUnit, 'minutes');
    assert.equal(minutes.relativeCount, 31);
    assert.equal(past.relativeUnit, null);
    assert.equal(past.relativeCount, 0);
  });
});

describe('picker localization parity', () => {
  it('defines each picker key in both English and Polish', () => {
    const rootDir = path.resolve(import.meta.dirname, '..', '..');
    const en = JSON.parse(fs.readFileSync(path.join(rootDir, 'i18n', 'en.json'), 'utf8')) as {
      createReminder: Record<string, unknown>;
    };
    const pl = JSON.parse(fs.readFileSync(path.join(rootDir, 'i18n', 'pl.json'), 'utf8')) as {
      createReminder: Record<string, unknown>;
    };
    const keys = [
      'changeDateA11y',
      'changeTimeA11y',
      'presetMinus1h',
      'presetIn1h',
      'relativeInMinutes',
      'relativeInHours',
      'relativeInDays',
      'todayLabel',
      'tomorrowLabel',
    ];

    for (const key of keys) {
      assert.equal(typeof en.createReminder[key], 'string', `Missing en createReminder.${key}`);
      assert.equal(typeof pl.createReminder[key], 'string', `Missing pl createReminder.${key}`);
    }
  });
});
