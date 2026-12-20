import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

import type { User } from '@/context/AuthContext';
import api from '@/services/api';
import {
  PROFILE_PICTURE_FALLBACK_JPEG_QUALITY,
  PROFILE_PICTURE_JPEG_QUALITY,
  PROFILE_PICTURE_TARGET_SIZE,
  buildJpegDataUri,
  computeCenterSquareCrop,
  validateProfilePictureDataUri,
} from '@/utils/profilePicture';

export type ProfilePictureSource = 'gallery' | 'camera';

export type PickProfilePictureResult =
  | { status: 'ok'; dataUri: string }
  | { status: 'cancelled' }
  | { status: 'permission_denied'; source: ProfilePictureSource }
  | { status: 'too_large' }
  | { status: 'error'; message: string };

const PICKER_OPTIONS: ImagePicker.ImagePickerOptions = {
  mediaTypes: ['images'],
  allowsEditing: true,
  aspect: [1, 1],
  quality: 0.9,
};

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

async function encodeSquareJpegAsync(
  uri: string,
  width: number | undefined,
  height: number | undefined,
  compress: number,
): Promise<string> {
  const context = ImageManipulator.manipulate(uri);
  let imageRef: Awaited<ReturnType<typeof context.renderAsync>> | null = null;

  try {
    const cropRect = computeCenterSquareCrop(width, height);
    if (cropRect) {
      context.crop(cropRect);
    }
    context.resize({
      width: PROFILE_PICTURE_TARGET_SIZE,
      height: PROFILE_PICTURE_TARGET_SIZE,
    });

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
 * Picks an image from the device gallery or camera, normalizes it to a 256x256
 * square JPEG Data URI within the 200 KB limit, and returns a discriminated result.
 */
export async function pickAndPrepareProfilePictureAsync(
  source: ProfilePictureSource,
): Promise<PickProfilePictureResult> {
  const effectiveSource: ProfilePictureSource = Platform.OS === 'web' ? 'gallery' : source;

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

    let dataUri = await encodeSquareJpegAsync(
      asset.uri,
      asset.width,
      asset.height,
      PROFILE_PICTURE_JPEG_QUALITY,
    );
    let validation = validateProfilePictureDataUri(dataUri);

    if (!validation.valid && validation.reason === 'too_large') {
      dataUri = await encodeSquareJpegAsync(
        asset.uri,
        asset.width,
        asset.height,
        PROFILE_PICTURE_FALLBACK_JPEG_QUALITY,
      );
      validation = validateProfilePictureDataUri(dataUri);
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
      message: getErrorMessage(error, 'Failed to process profile picture'),
    };
  }
}

/** Validates and uploads a square JPEG Data URI as the authenticated user's avatar. */
export async function uploadProfilePictureAsync(dataUri: string): Promise<User> {
  const validation = validateProfilePictureDataUri(dataUri);
  if (!validation.valid) {
    throw new Error(`Invalid profile picture: ${validation.reason}`);
  }

  const response = await api.put<User>('/auth/me/picture', { picture: dataUri });
  return response.data;
}

/** Removes the authenticated user's profile picture on the backend. */
export async function removeProfilePictureAsync(): Promise<User> {
  const response = await api.delete<User>('/auth/me/picture');
  return response.data;
}
