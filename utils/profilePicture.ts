export const PROFILE_PICTURE_TARGET_SIZE = 256;
export const PROFILE_PICTURE_JPEG_QUALITY = 0.78;
export const PROFILE_PICTURE_FALLBACK_JPEG_QUALITY = 0.5;
export const MAX_PROFILE_PICTURE_BYTES = 200 * 1024; // 204,800 bytes

export type AllowedProfilePictureMime = 'image/jpeg' | 'image/png' | 'image/webp';
export type ProfilePictureValidationError =
  | 'empty'
  | 'invalid_format'
  | 'too_large'
  | 'invalid_base64';

export type ProfilePictureValidationResult =
  | { valid: true; byteLength: number; mimeType: AllowedProfilePictureMime }
  | { valid: false; reason: ProfilePictureValidationError };

export interface SquareCropRect {
  originX: number;
  originY: number;
  width: number;
  height: number;
}

export interface DisplayUserLike {
  full_name?: string | null;
  username?: string | null;
}

const DATA_URI_PATTERN = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/;
const STRICT_BASE64_PATTERN = /^[A-Za-z0-9+/]+={0,2}$/;

/** Computes a centered 1:1 crop rectangle when dimensions are valid and unequal. */
export function computeCenterSquareCrop(
  width: number | undefined,
  height: number | undefined,
): SquareCropRect | null {
  if (
    typeof width !== 'number' ||
    typeof height !== 'number' ||
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width <= 0 ||
    height <= 0 ||
    width === height
  ) {
    return null;
  }

  const side = Math.min(width, height);
  return {
    originX: Math.floor((width - side) / 2),
    originY: Math.floor((height - side) / 2),
    width: side,
    height: side,
  };
}

/** Returns the exact UTF-8 byte length of a string without relying on Node-only APIs. */
export function getUtf8ByteLength(value: string): number {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(value).length;
  }

  let bytes = 0;
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 0x7f) {
      bytes += 1;
    } else if (code <= 0x7ff) {
      bytes += 2;
    } else if (code >= 0xd800 && code <= 0xdbff) {
      const next = value.charCodeAt(i + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        bytes += 4;
        i += 1;
      } else {
        bytes += 3;
      }
    } else {
      bytes += 3;
    }
  }
  return bytes;
}

/** Normalizes a raw base64 JPEG payload by stripping whitespace and adding the Data URI prefix. */
export function buildJpegDataUri(base64: string): string {
  const sanitized = base64.replace(/\s+/g, '');
  return `data:image/jpeg;base64,${sanitized}`;
}

function isStrictValidBase64(payload: string): boolean {
  if (payload.length === 0 || payload.length % 4 !== 0) {
    return false;
  }
  if (!STRICT_BASE64_PATTERN.test(payload)) {
    return false;
  }
  const paddingLength = payload.endsWith('==') ? 2 : payload.endsWith('=') ? 1 : 0;
  const decodedBytes = (payload.length / 4) * 3 - paddingLength;
  return decodedBytes > 0;
}

/** Validates an image Data URI against allowed MIME types, strict base64 syntax, and a byte cap. */
export function validateImageDataUri(
  uri: string | null | undefined,
  maxBytes: number,
): ProfilePictureValidationResult {
  if (typeof uri !== 'string' || uri.trim().length === 0) {
    return { valid: false, reason: 'empty' };
  }

  const match = DATA_URI_PATTERN.exec(uri);
  if (!match) {
    return { valid: false, reason: 'invalid_format' };
  }

  const mimeType = match[1] as AllowedProfilePictureMime;
  const payload = match[2];

  if (!isStrictValidBase64(payload)) {
    return { valid: false, reason: 'invalid_base64' };
  }

  const byteLength = getUtf8ByteLength(uri);
  if (byteLength > maxBytes) {
    return { valid: false, reason: 'too_large' };
  }

  return {
    valid: true,
    byteLength,
    mimeType,
  };
}

/** Validates an image Data URI against allowed MIME types, strict base64 syntax, and 200 KB cap. */
export function validateProfilePictureDataUri(
  uri: string | null | undefined,
): ProfilePictureValidationResult {
  return validateImageDataUri(uri, MAX_PROFILE_PICTURE_BYTES);
}

/** Derives a single uppercased avatar initial from full name, username, or '?'. */
export function getAvatarInitial(
  fullName?: string | null,
  username?: string | null,
): string {
  const trimmedName = typeof fullName === 'string' ? fullName.trim() : '';
  const trimmedUsername = typeof username === 'string' ? username.trim() : '';
  const source = trimmedName || trimmedUsername;
  if (!source) {
    return '?';
  }
  const firstChar = Array.from(source)[0];
  return firstChar ? firstChar.toUpperCase() : '?';
}

/** Resolves a reminder counterparty display label from full name, @username, or fallback. */
export function getUserDisplayName(
  user: DisplayUserLike | null | undefined,
  fallbackLabel: string,
): string {
  const trimmedName = typeof user?.full_name === 'string' ? user.full_name.trim() : '';
  if (trimmedName) {
    return trimmedName;
  }

  const trimmedUsername = typeof user?.username === 'string' ? user.username.trim() : '';
  if (trimmedUsername) {
    return `@${trimmedUsername}`;
  }

  return fallbackLabel;
}
