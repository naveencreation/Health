import * as FileSystem from 'expo-file-system/legacy';
import { sanitizeScopedUid } from './keys';

/**
 * Training progress photos and "your photos" live ONLY on the phone: files are copied into a
 * per-user folder of the document directory and referenced from ScopedStorage metadata. Nothing
 * here touches Firebase, analytics or logs.
 */

const root = (): string => `${FileSystem.documentDirectory ?? ''}progress/`;

/** Folder holding one user's progress files (`guest` for the guest/demo session). */
export const progressDirFor = (uid?: string): string => `${root()}${sanitizeScopedUid(uid)}/`;

async function ensureDir(dir: string): Promise<void> {
  const info = await FileSystem.getInfoAsync(dir);
  if (!info.exists) await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
}

/** Copies a picked image into the user's progress folder and returns the stored file URI. */
export async function saveProgressImage(
  uid: string | undefined,
  sourceUri: string,
  id: string
): Promise<string> {
  const dir = progressDirFor(uid);
  await ensureDir(dir);
  const dest = `${dir}${id}.jpg`;
  await FileSystem.copyAsync({ from: sourceUri, to: dest });
  return dest;
}

/** Deletes one stored image. Never throws: a missing file is already the wanted state. */
export async function deleteProgressImage(uri: string | undefined): Promise<void> {
  if (!uri) return;
  try {
    await FileSystem.deleteAsync(uri, { idempotent: true });
  } catch {
    // Best effort
  }
}

/** Deletes every progress file of one user (account deletion). Never throws. */
export async function eraseProgressFiles(uid: string): Promise<void> {
  try {
    await FileSystem.deleteAsync(progressDirFor(uid), { idempotent: true });
  } catch {
    // Best effort: the account is already gone
  }
}

export type PickPhotoResult =
  | { status: 'ok'; uri: string }
  | { status: 'cancelled' }
  | { status: 'denied' }
  | { status: 'error' };

/** Camera or gallery. The gallery needs no permission (system picker); the camera does. */
export async function pickProgressPhoto(source: 'camera' | 'library'): Promise<PickPhotoResult> {
  try {
    // Lazy: keeps the native picker out of every module that only erases files
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const ImagePicker = require('expo-image-picker') as typeof import('expo-image-picker');
    if (source === 'camera') {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) return { status: 'denied' };
    }
    const options = {
      mediaTypes: ['images'] as 'images'[],
      allowsEditing: false,
      quality: 0.7,
    };
    const result =
      source === 'camera'
        ? await ImagePicker.launchCameraAsync(options)
        : await ImagePicker.launchImageLibraryAsync(options);
    const uri = result.assets?.[0]?.uri;
    if (result.canceled || !uri) return { status: 'cancelled' };
    return { status: 'ok', uri };
  } catch {
    return { status: 'error' };
  }
}
