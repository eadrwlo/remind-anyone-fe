import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

import api from '@/services/api';
import { buildJpegDataUri } from '@/utils/profilePicture';
import {
  REMINDER_PHOTO_FALLBACK_JPEG_QUALITY,
  REMINDER_PHOTO_FALLBACK_MAX_EDGE,
  REMINDER_PHOTO_JPEG_QUALITY,
  REMINDER_PHOTO_MAX_EDGE,
  type ReminderPhotoKind,
  buildReminderPhotoCacheKey,
  computeBoundedDimensions,
  validateReminderPhotoDataUri,
} from '@/utils/reminderPhoto';

export type ReminderPhotoSource = 'gallery' | 'camera';

export type PickReminderPhotoResult =
  | { status: 'ok'; dataUri: string }
  | { status: 'cancelled' }
  | { status: 'permission_denied'; source: ReminderPhotoSource }
  | { status: 'too_large' }
  | { status: 'error'; message: string };

const PICKER_OPTIONS: ImagePicker.ImagePickerOptions = {
  mediaTypes: ['images'],
  allowsEditing: false,
  quality: 0.9,
};

const photoCache = new Map<string, string>();
const inFlightRequests = new Map<string, Promise<string>>();
let cacheGeneration = 0;

function isPermissionError(error: unknown): boolean {
  if (!error || typeof error !== 'object') {
    return false;
  }
  const record = error as { code?: unknown; message?: unknown };
  const code = typeof record.code === 'string' ? record.code : '';
  const message = typeof record.message === 'string' ? record.message : '';
  return /permission|denied|unauthorized|not[_ ]authorized/i.test(`${code} ${message}`);
}

function getErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message;
  }
  return fallback;
}

async function encodeBoundedJpegAsync(
  uri: string,
  width: number | undefined,
  height: number | undefined,
  maxEdge: number,
  compress: number,
): Promise<string> {
  const context = ImageManipulator.manipulate(uri);
  let imageRef: Awaited<ReturnType<typeof context.renderAsync>> | null = null;

  try {
    const targetDimensions = computeBoundedDimensions(width, height, maxEdge);
    if (targetDimensions) {
      context.resize(targetDimensions);
    }

    imageRef = await context.renderAsync();
    const saved = await imageRef.saveAsync({
      format: SaveFormat.JPEG,
      compress,
      base64: true,
    });

    if (!saved.base64) {
      throw new Error('Image manipulation did not return base64 data');
    }

    return buildJpegDataUri(saved.base64);
  } finally {
    imageRef?.release?.();
    context?.release?.();
  }
}

/**
 * Picks an image from the device gallery or camera without square-cropping,
 * resizes proportionally within the bounded max edge, and returns a validated
 * JPEG Data URI under the 500 KB limit.
 */
export async function pickAndPrepareReminderPhotoAsync(
  source: ReminderPhotoSource,
): Promise<PickReminderPhotoResult> {
  const effectiveSource: ReminderPhotoSource = Platform.OS === 'web' ? 'gallery' : source;

  try {
    let result: ImagePicker.ImagePickerResult;

    if (effectiveSource === 'camera') {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        return { status: 'permission_denied', source: 'camera' };
      }
      result = await ImagePicker.launchCameraAsync(PICKER_OPTIONS);
    } else {
      result = await ImagePicker.launchImageLibraryAsync(PICKER_OPTIONS);
    }

    const asset = result.assets?.[0];
    if (result.canceled || !asset?.uri) {
      return { status: 'cancelled' };
    }

    let dataUri = await encodeBoundedJpegAsync(
      asset.uri,
      asset.width,
      asset.height,
      REMINDER_PHOTO_MAX_EDGE,
      REMINDER_PHOTO_JPEG_QUALITY,
    );
    let validation = validateReminderPhotoDataUri(dataUri);

    if (!validation.valid && validation.reason === 'too_large') {
      dataUri = await encodeBoundedJpegAsync(
        asset.uri,
        asset.width,
        asset.height,
        REMINDER_PHOTO_FALLBACK_MAX_EDGE,
        REMINDER_PHOTO_FALLBACK_JPEG_QUALITY,
      );
      validation = validateReminderPhotoDataUri(dataUri);
    }

    if (!validation.valid) {
      return validation.reason === 'too_large'
        ? { status: 'too_large' }
        : { status: 'error', message: 'Invalid image output' };
    }

    return { status: 'ok', dataUri };
  } catch (error) {
    if (isPermissionError(error)) {
      return { status: 'permission_denied', source: effectiveSource };
    }
    return {
      status: 'error',
      message: getErrorMessage(error, 'Failed to process photo'),
    };
  }
}

/** Returns a cached reminder photo Data URI if already loaded in memory, otherwise null. */
export function getCachedReminderPhoto(
  reminderId: number,
  kind: ReminderPhotoKind,
): string | null {
  return photoCache.get(buildReminderPhotoCacheKey(reminderId, kind)) ?? null;
}

/** Stores a reminder photo Data URI in the in-memory cache. */
export function seedReminderPhotoCache(
  reminderId: number,
  kind: ReminderPhotoKind,
  dataUri: string,
): void {
  photoCache.set(buildReminderPhotoCacheKey(reminderId, kind), dataUri);
}

/** Clears all cached reminder photos and cancels tracking of prior in-flight writes. */
export function clearReminderPhotoCache(): void {
  cacheGeneration += 1;
  photoCache.clear();
  inFlightRequests.clear();
}

/**
 * Lazily fetches a reminder's attachment or completion photo, serving from the
 * in-memory cache when available and deduplicating concurrent in-flight requests.
 */
export async function fetchReminderPhotoAsync(
  reminderId: number,
  kind: ReminderPhotoKind,
): Promise<string> {
  const key = buildReminderPhotoCacheKey(reminderId, kind);
  const cached = photoCache.get(key);
  if (cached !== undefined) {
    return cached;
  }

  const existingRequest = inFlightRequests.get(key);
  if (existingRequest) {
    return existingRequest;
  }

  const generation = cacheGeneration;
  const request = api
    .get<{ photo: string }>(`/reminders/${reminderId}/photo/${kind}`)
    .then((response) => {
      const photo = response.data.photo;
      if (generation === cacheGeneration) {
        photoCache.set(key, photo);
      }
      return photo;
    })
    .finally(() => {
      if (inFlightRequests.get(key) === request) {
        inFlightRequests.delete(key);
      }
    });

  inFlightRequests.set(key, request);
  return request;
}
