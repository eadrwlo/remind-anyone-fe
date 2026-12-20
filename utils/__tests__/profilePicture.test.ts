import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { describe, it } from 'node:test';

const require = createRequire(import.meta.url);
const {
  MAX_PROFILE_PICTURE_BYTES,
  PROFILE_PICTURE_FALLBACK_JPEG_QUALITY,
  PROFILE_PICTURE_JPEG_QUALITY,
  PROFILE_PICTURE_TARGET_SIZE,
  buildJpegDataUri,
  computeCenterSquareCrop,
  getAvatarInitial,
  getUserDisplayName,
  getUtf8ByteLength,
  validateProfilePictureDataUri,
} = require('../profilePicture.ts') as typeof import('../profilePicture');

describe('profilePicture constants', () => {
  it('exposes expected target size, qualities, and 200 KB cap', () => {
    assert.equal(PROFILE_PICTURE_TARGET_SIZE, 256);
    assert.equal(PROFILE_PICTURE_JPEG_QUALITY, 0.78);
    assert.equal(PROFILE_PICTURE_FALLBACK_JPEG_QUALITY, 0.5);
    assert.equal(MAX_PROFILE_PICTURE_BYTES, 204_800);
  });
});

describe('computeCenterSquareCrop', () => {
  it('crops landscape dimensions horizontally around the center', () => {
    assert.deepEqual(computeCenterSquareCrop(1200, 800), {
      originX: 200,
      originY: 0,
      width: 800,
      height: 800,
    });
  });

  it('crops portrait dimensions vertically around the center', () => {
    assert.deepEqual(computeCenterSquareCrop(600, 1000), {
      originX: 0,
      originY: 200,
      width: 600,
      height: 600,
    });
  });

  it('floors odd pixel differences to integer coordinates', () => {
    assert.deepEqual(computeCenterSquareCrop(101, 100), {
      originX: 0,
      originY: 0,
      width: 100,
      height: 100,
    });
  });

  it('returns null when dimensions are already square', () => {
    assert.equal(computeCenterSquareCrop(500, 500), null);
  });

  it('returns null for missing, zero, negative, NaN, or infinite dimensions', () => {
    assert.equal(computeCenterSquareCrop(undefined, 500), null);
    assert.equal(computeCenterSquareCrop(500, undefined), null);
    assert.equal(computeCenterSquareCrop(undefined, undefined), null);
    assert.equal(computeCenterSquareCrop(0, 500), null);
    assert.equal(computeCenterSquareCrop(500, 0), null);
    assert.equal(computeCenterSquareCrop(-100, 500), null);
    assert.equal(computeCenterSquareCrop(500, -100), null);
    assert.equal(computeCenterSquareCrop(Number.NaN, 500), null);
    assert.equal(computeCenterSquareCrop(500, Number.NaN), null);
    assert.equal(computeCenterSquareCrop(Number.POSITIVE_INFINITY, 500), null);
    assert.equal(computeCenterSquareCrop(500, Number.NEGATIVE_INFINITY), null);
  });
});

describe('getUtf8ByteLength and buildJpegDataUri', () => {
  it('counts ASCII and multi-byte UTF-8 characters accurately', () => {
    assert.equal(getUtf8ByteLength(''), 0);
    assert.equal(getUtf8ByteLength('hello'), 5);
    assert.equal(getUtf8ByteLength('Żółć'), 8);
    assert.equal(getUtf8ByteLength('😀'), 4);
  });

  it('strips whitespace/newlines and prepends the JPEG Data URI prefix', () => {
    assert.equal(
      buildJpegDataUri('  /9j/4AAQ\nSkZJRg== \r\n '),
      'data:image/jpeg;base64,/9j/4AAQSkZJRg==',
    );
  });
});

describe('validateProfilePictureDataUri', () => {
  it('rejects null, undefined, empty, and whitespace-only values as empty', () => {
    assert.deepEqual(validateProfilePictureDataUri(null), { valid: false, reason: 'empty' });
    assert.deepEqual(validateProfilePictureDataUri(undefined), { valid: false, reason: 'empty' });
    assert.deepEqual(validateProfilePictureDataUri(''), { valid: false, reason: 'empty' });
    assert.deepEqual(validateProfilePictureDataUri('   \n\t  '), { valid: false, reason: 'empty' });
  });

  it('accepts valid jpeg, png, and webp Data URIs within size cap', () => {
    const jpeg = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';
    const png = 'data:image/png;base64,iVBORw0KGgo=';
    const webp = 'data:image/webp;base64,UklGRh4AAABXRUJQ';

    assert.deepEqual(validateProfilePictureDataUri(jpeg), {
      valid: true,
      byteLength: jpeg.length,
      mimeType: 'image/jpeg',
    });
    assert.deepEqual(validateProfilePictureDataUri(png), {
      valid: true,
      byteLength: png.length,
      mimeType: 'image/png',
    });
    assert.deepEqual(validateProfilePictureDataUri(webp), {
      valid: true,
      byteLength: webp.length,
      mimeType: 'image/webp',
    });
  });

  it('rejects disallowed MIME types, URLs, and scripts as invalid_format', () => {
    const invalidInputs = [
      'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=',
      'javascript:alert(1)',
      'http://example.com/avatar.jpg',
      'https://example.com/avatar.jpg',
      'data:text/html;base64,PHNjcmlwdD4=',
      'data:image/jpeg;base64,!!!invalid!!!',
      '  data:image/jpeg;base64,/9j/4AAQ',
    ];

    for (const input of invalidInputs) {
      assert.deepEqual(validateProfilePictureDataUri(input), {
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
      assert.deepEqual(validateProfilePictureDataUri(input), {
        valid: false,
        reason: 'invalid_base64',
      });
    }
  });

  it('enforces the 204,800-byte boundary for valid base64 Data URIs', () => {
    const jpegPrefix = 'data:image/jpeg;base64,'; // 23 bytes
    // Largest valid 4-byte-aligned base64 payload fitting <= 204,800 bytes is 204,776 chars (total 204,799 bytes).
    const maxValidJpeg = `${jpegPrefix}${'A'.repeat(204_776)}`;
    assert.equal(maxValidJpeg.length, 204_799);
    assert.deepEqual(validateProfilePictureDataUri(maxValidJpeg), {
      valid: true,
      byteLength: 204_799,
      mimeType: 'image/jpeg',
    });

    // Next 4-byte-aligned base64 payload is 204,780 chars (total 204,803 bytes > 204,800).
    const oversizedJpeg = `${jpegPrefix}${'A'.repeat(204_780)}`;
    assert.equal(oversizedJpeg.length, 204_803);
    assert.deepEqual(validateProfilePictureDataUri(oversizedJpeg), {
      valid: false,
      reason: 'too_large',
    });

    const pngPrefix = 'data:image/png;base64,'; // 22 bytes
    const maxValidPng = `${pngPrefix}${'A'.repeat(204_776)}`;
    assert.equal(maxValidPng.length, 204_798);
    assert.deepEqual(validateProfilePictureDataUri(maxValidPng), {
      valid: true,
      byteLength: 204_798,
      mimeType: 'image/png',
    });

    const oversizedPng = `${pngPrefix}${'A'.repeat(204_780)}`;
    assert.equal(oversizedPng.length, 204_802);
    assert.deepEqual(validateProfilePictureDataUri(oversizedPng), {
      valid: false,
      reason: 'too_large',
    });
  });
});

describe('getAvatarInitial', () => {
  it('prefers trimmed fullName, then trimmed username, then ?', () => {
    assert.equal(getAvatarInitial('  alice smith ', 'bob'), 'A');
    assert.equal(getAvatarInitial('  łukasz', 'lukasz'), 'Ł');
    assert.equal(getAvatarInitial('   ', '  charlie '), 'C');
    assert.equal(getAvatarInitial(null, 'delta'), 'D');
    assert.equal(getAvatarInitial(null, null), '?');
    assert.equal(getAvatarInitial('   ', '   '), '?');
  });
});

describe('getUserDisplayName', () => {
  it('returns trimmed full_name, else @username, else fallbackLabel', () => {
    assert.equal(
      getUserDisplayName({ full_name: ' Alice Smith ', username: 'alice' }, 'Unknown'),
      'Alice Smith',
    );
    assert.equal(
      getUserDisplayName({ full_name: '   ', username: ' alice ' }, 'Unknown'),
      '@alice',
    );
    assert.equal(
      getUserDisplayName({ full_name: null, username: 'bob' }, 'Unknown'),
      '@bob',
    );
    assert.equal(
      getUserDisplayName({ full_name: '', username: '  ' }, 'Unknown user'),
      'Unknown user',
    );
    assert.equal(getUserDisplayName(null, 'Unknown user'), 'Unknown user');
    assert.equal(getUserDisplayName(undefined, 'Nieznany użytkownik'), 'Nieznany użytkownik');
  });
});
