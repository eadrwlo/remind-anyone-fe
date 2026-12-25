import {
  type AllowedProfilePictureMime,
  type ProfilePictureValidationResult,
  validateImageDataUri,
} from './profilePicture.ts';

export const REMINDER_PHOTO_MAX_EDGE = 1440;
export const REMINDER_PHOTO_JPEG_QUALITY = 0.76;
export const REMINDER_PHOTO_FALLBACK_MAX_EDGE = 1280;
export const REMINDER_PHOTO_FALLBACK_JPEG_QUALITY = 0.68;
export const MAX_REMINDER_PHOTO_BYTES = 500 * 1024; // 512,000 bytes

export type ReminderPhotoKind = 'attachment' | 'completion';

export type ReminderPhotoValidationResult =
  | { valid: true; byteLength: number; mimeType: AllowedProfilePictureMime }
  | { valid: false; reason: 'empty' | 'invalid_format' | 'too_large' | 'invalid_base64' };

export interface BoundedImageDimensions {
  width: number;
  height: number;
}

/**
 * Computes proportionally scaled integer dimensions so the longer edge equals `maxEdge`.
 * Returns `null` for invalid inputs or when both dimensions are already `<= maxEdge` (never upscales).
 */
export function computeBoundedDimensions(
  width: number | undefined,
  height: number | undefined,
  maxEdge: number,
): BoundedImageDimensions | null {
  if (
    typeof width !== 'number' ||
    typeof height !== 'number' ||
    typeof maxEdge !== 'number' ||
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    !Number.isFinite(maxEdge) ||
    width <= 0 ||
    height <= 0 ||
    maxEdge <= 0
  ) {
    return null;
  }

  if (width <= maxEdge && height <= maxEdge) {
    return null;
  }

  const targetMaxEdge = Math.max(1, Math.round(maxEdge));
  if (width >= height) {
    return {
      width: targetMaxEdge,
      height: Math.max(1, Math.round((height / width) * targetMaxEdge)),
    };
  }

  return {
    width: Math.max(1, Math.round((width / height) * targetMaxEdge)),
    height: targetMaxEdge,
  };
}

/** Validates a reminder photo Data URI against allowed MIME types, strict base64 syntax, and 500 KB cap. */
export function validateReminderPhotoDataUri(
  uri: string | null | undefined,
): ReminderPhotoValidationResult {
  const result: ProfilePictureValidationResult = validateImageDataUri(
    uri,
    MAX_REMINDER_PHOTO_BYTES,
  );
  return result;
}

/** Builds a deterministic in-memory cache key for a reminder's attachment or completion photo. */
export function buildReminderPhotoCacheKey(
  reminderId: number,
  kind: ReminderPhotoKind,
): string {
  return `${reminderId}:${kind}`;
}
