import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { describe, it } from 'node:test';

const require = createRequire(import.meta.url);
const {
  MAX_REMINDER_PHOTO_BYTES,
  REMINDER_PHOTO_FALLBACK_JPEG_QUALITY,
  REMINDER_PHOTO_FALLBACK_MAX_EDGE,
  REMINDER_PHOTO_JPEG_QUALITY,
  REMINDER_PHOTO_MAX_EDGE,
  buildReminderPhotoCacheKey,
  computeBoundedDimensions,
  validateReminderPhotoDataUri,
} = require('../reminderPhoto.ts') as typeof import('../reminderPhoto');

describe('reminderPhoto constants', () => {
  it('exposes expected max edges, qualities, and 500 KB byte cap', () => {
    assert.equal(REMINDER_PHOTO_MAX_EDGE, 1440);
    assert.equal(REMINDER_PHOTO_JPEG_QUALITY, 0.76);
    assert.equal(REMINDER_PHOTO_FALLBACK_MAX_EDGE, 1280);
    assert.equal(REMINDER_PHOTO_FALLBACK_JPEG_QUALITY, 0.68);
    assert.equal(MAX_REMINDER_PHOTO_BYTES, 512_000);
  });
});

describe('computeBoundedDimensions', () => {
  it('scales landscape images proportionally so width equals maxEdge', () => {
    assert.deepEqual(computeBoundedDimensions(2880, 1440, 1440), {
      width: 1440,
      height: 720,
    });
    assert.deepEqual(computeBoundedDimensions(4032, 3024, 1440), {
      width: 1440,
      height: 1080,
    });
  });

  it('scales portrait images proportionally so height equals maxEdge', () => {
    assert.deepEqual(computeBoundedDimensions(1500, 3000, 1440), {
      width: 720,
      height: 1440,
    });
    assert.deepEqual(computeBoundedDimensions(3024, 4032, 1280), {
      width: 960,
      height: 1280,
    });
  });

  it('scales square images larger than maxEdge to maxEdge x maxEdge', () => {
    assert.deepEqual(computeBoundedDimensions(2048, 2048, 1440), {
      width: 1440,
      height: 1440,
    });
  });

  it('clamps ultra-thin aspect ratios to at least 1 pixel on the shorter side', () => {
    assert.deepEqual(computeBoundedDimensions(10000, 1, 1440), {
      width: 1440,
      height: 1,
    });
    assert.deepEqual(computeBoundedDimensions(1, 10000, 1440), {
      width: 1,
      height: 1440,
    });
  });

  it('returns null when both dimensions are already smaller than or equal to maxEdge (never upscales)', () => {
    assert.equal(computeBoundedDimensions(1440, 1080, 1440), null);
    assert.equal(computeBoundedDimensions(1080, 1440, 1440), null);
    assert.equal(computeBoundedDimensions(1440, 1440, 1440), null);
    assert.equal(computeBoundedDimensions(800, 600, 1440), null);
  });

  it('returns null for missing, zero, negative, NaN, or infinite inputs', () => {
    assert.equal(computeBoundedDimensions(undefined, 1000, 1440), null);
    assert.equal(computeBoundedDimensions(1000, undefined, 1440), null);
    assert.equal(computeBoundedDimensions(undefined, undefined, 1440), null);
    assert.equal(computeBoundedDimensions(0, 2000, 1440), null);
    assert.equal(computeBoundedDimensions(2000, 0, 1440), null);
    assert.equal(computeBoundedDimensions(-2000, 1000, 1440), null);
    assert.equal(computeBoundedDimensions(2000, -1000, 1440), null);
    assert.equal(computeBoundedDimensions(2000, 1000, 0), null);
    assert.equal(computeBoundedDimensions(2000, 1000, -1440), null);
    assert.equal(computeBoundedDimensions(Number.NaN, 1000, 1440), null);
    assert.equal(computeBoundedDimensions(2000, Number.NaN, 1440), null);
    assert.equal(computeBoundedDimensions(2000, 1000, Number.NaN), null);
    assert.equal(computeBoundedDimensions(Number.POSITIVE_INFINITY, 1000, 1440), null);
    assert.equal(computeBoundedDimensions(2000, Number.NEGATIVE_INFINITY, 1440), null);
    assert.equal(computeBoundedDimensions(2000, 1000, Number.POSITIVE_INFINITY), null);
  });
});

describe('validateReminderPhotoDataUri', () => {
  it('rejects null, undefined, empty, and whitespace-only values as empty', () => {
    assert.deepEqual(validateReminderPhotoDataUri(null), { valid: false, reason: 'empty' });
    assert.deepEqual(validateReminderPhotoDataUri(undefined), { valid: false, reason: 'empty' });
    assert.deepEqual(validateReminderPhotoDataUri(''), { valid: false, reason: 'empty' });
    assert.deepEqual(validateReminderPhotoDataUri('  \n\t '), { valid: false, reason: 'empty' });
  });

  it('accepts valid jpeg, png, and webp Data URIs within the 500 KB cap', () => {
    const jpeg = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';
    const png = 'data:image/png;base64,iVBORw0KGgo=';
    const webp = 'data:image/webp;base64,UklGRh4AAABXRUJQ';

    assert.deepEqual(validateReminderPhotoDataUri(jpeg), {
      valid: true,
      byteLength: jpeg.length,
      mimeType: 'image/jpeg',
    });
    assert.deepEqual(validateReminderPhotoDataUri(png), {
      valid: true,
      byteLength: png.length,
      mimeType: 'image/png',
    });
    assert.deepEqual(validateReminderPhotoDataUri(webp), {
      valid: true,
      byteLength: webp.length,
      mimeType: 'image/webp',
    });
  });

  it('rejects disallowed MIME types, URLs, and malformed prefixes as invalid_format', () => {
    const invalidInputs = [
      'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=',
      'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7',
      'http://example.com/photo.jpg',
      'https://example.com/photo.jpg',
      'javascript:alert(1)',
      'data:image/jpeg;base64,!!!invalid!!!',
      ' data:image/jpeg;base64,/9j/4AAQSkZJRg==',
    ];

    for (const input of invalidInputs) {
      assert.deepEqual(validateReminderPhotoDataUri(input), {
        valid: false,
        reason: 'invalid_format',
      });
    }
  });

  it('rejects malformed base64 payloads as invalid_base64', () => {
    const malformed = [
      'data:image/jpeg;base64,ABC',
      'data:image/jpeg;base64,====',
      'data:image/jpeg;base64,A===',
      'data:image/jpeg;base64,AB=C',
      'data:image/jpeg;base64,AB==CD==',
    ];

    for (const input of malformed) {
      assert.deepEqual(validateReminderPhotoDataUri(input), {
        valid: false,
        reason: 'invalid_base64',
      });
    }
  });

  it('enforces the exact 512,000-byte boundary', () => {
    const pngPrefix = 'data:image/png;base64,'; // 22 bytes
    // 22 + 511,978 = 512,000 bytes exact, and 511,978 % 4 === 2 -> invalid length!
    // Use 511,976 base64 chars + 22 prefix = 511,998 bytes (valid, <= 512,000),
    // and test exact 512,000 bytes with image/webp prefix (23 bytes) or jpeg (23 bytes)?
    // Wait: 512,000 - 24 ('data:image/webp;base64,' is 23 bytes). Let's test exact 512,000!
    // With 22-byte png prefix: 512,000 - 22 = 511,978 (not % 4).
    // With 23-byte jpeg prefix: 512,000 - 23 = 511,977 (not % 4).
    // Actually 511,976 + 22 = 511,998 <= 512,000; 511,980 + 22 = 512,002 > 512,000.
    // What about exact 512,000 with padding? Base64 length MUST be a multiple of 4, so
    // payload.length % 4 === 0. Since 512,000 % 4 === 0, exact 512,000 bytes occurs when
    // prefix.length % 4 === 0 (not 22 or 23). So 511,999 bytes (23 + 511,976) is the largest
    // valid JPEG Data URI <= 512,000 bytes, and 512,003 bytes (23 + 511,980) is the smallest > 512,000.
    const jpegPrefix = 'data:image/jpeg;base64,'; // 23 bytes
    const maxValidJpeg = `${jpegPrefix}${'A'.repeat(511_976)}`;
    assert.equal(maxValidJpeg.length, 511_999);
    assert.deepEqual(validateReminderPhotoDataUri(maxValidJpeg), {
      valid: true,
      byteLength: 511_999,
      mimeType: 'image/jpeg',
    });

    const oversizedJpeg = `${jpegPrefix}${'A'.repeat(511_980)}`;
    assert.equal(oversizedJpeg.length, 512_003);
    assert.deepEqual(validateReminderPhotoDataUri(oversizedJpeg), {
      valid: false,
      reason: 'too_large',
    });

    const maxValidPng = `${pngPrefix}${'A'.repeat(511_976)}`;
    assert.equal(maxValidPng.length, 511_998);
    assert.deepEqual(validateReminderPhotoDataUri(maxValidPng), {
      valid: true,
      byteLength: 511_998,
      mimeType: 'image/png',
    });

    const oversizedPng = `${pngPrefix}${'A'.repeat(511_980)}`;
    assert.equal(oversizedPng.length, 512_002);
    assert.deepEqual(validateReminderPhotoDataUri(oversizedPng), {
      valid: false,
      reason: 'too_large',
    });
  });
});

describe('buildReminderPhotoCacheKey', () => {
  it('builds deterministic cache keys per reminder ID and photo kind', () => {
    assert.equal(buildReminderPhotoCacheKey(42, 'attachment'), '42:attachment');
    assert.equal(buildReminderPhotoCacheKey(42, 'completion'), '42:completion');
    assert.notEqual(
      buildReminderPhotoCacheKey(42, 'attachment'),
      buildReminderPhotoCacheKey(42, 'completion'),
    );
    assert.notEqual(
      buildReminderPhotoCacheKey(4, 'attachment'),
      buildReminderPhotoCacheKey(42, 'attachment'),
    );
  });
});

describe('EN and PL reminder photo i18n parity', () => {
  it('defines matching non-empty photo keys in en.json and pl.json', () => {
    const rootDir = path.resolve(import.meta.dirname, '..', '..');
    const enJson = JSON.parse(fs.readFileSync(path.join(rootDir, 'i18n', 'en.json'), 'utf8')) as {
      createReminder?: Record<string, unknown>;
      reminders?: Record<string, unknown>;
    };
    const plJson = JSON.parse(fs.readFileSync(path.join(rootDir, 'i18n', 'pl.json'), 'utf8')) as {
      createReminder?: Record<string, unknown>;
      reminders?: Record<string, unknown>;
    };

    const createReminderKeys = [
      'attachPhotoLabel',
      'takePhoto',
      'chooseFromGallery',
      'removePhoto',
      'photoTooLarge',
      'photoError',
    ];
    const remindersKeys = [
      'doneWithPhoto',
      'attachmentPhotoBadge',
      'proofPhotoBadge',
      'photoViewerClose',
      'photoLoadError',
      'chooseProofSourceTitle',
      'chooseProofSourceBody',
    ];

    for (const key of createReminderKeys) {
      assert.equal(typeof enJson.createReminder?.[key], 'string', `en.createReminder.${key}`);
      assert.ok((enJson.createReminder?.[key] as string).trim().length > 0);
      assert.equal(typeof plJson.createReminder?.[key], 'string', `pl.createReminder.${key}`);
      assert.ok((plJson.createReminder?.[key] as string).trim().length > 0);
    }

    for (const key of remindersKeys) {
      assert.equal(typeof enJson.reminders?.[key], 'string', `en.reminders.${key}`);
      assert.ok((enJson.reminders?.[key] as string).trim().length > 0);
      assert.equal(typeof plJson.reminders?.[key], 'string', `pl.reminders.${key}`);
      assert.ok((plJson.reminders?.[key] as string).trim().length > 0);
    }
  });
});
