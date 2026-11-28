import * as FileSystem from 'expo-file-system/legacy';
import { ref, uploadString, getDownloadURL, deleteObject, listAll } from 'firebase/storage';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { storage, auth } from '@/services/firebase';
import { AI_CONFIG } from '@/services/ai/config/AIConfig';

const MEALS_DIR = `${FileSystem.documentDirectory || ''}meals/`;

async function ensureMealsDirectoryAsync(): Promise<void> {
  if (!FileSystem.documentDirectory) return;
  const dirInfo = await FileSystem.getInfoAsync(MEALS_DIR);
  if (!dirInfo.exists) {
    await FileSystem.makeDirectoryAsync(MEALS_DIR, { intermediates: true });
  }
}

/**
 * Strips data URL scheme prefixes (e.g., 'data:image/jpeg;base64,')
 * to yield a pure Base64 string for storage operations.
 */
function cleanBase64Data(raw: string): string {
  const commaIdx = raw.indexOf(',');
  if (commaIdx !== -1 && raw.startsWith('data:')) {
    return raw.slice(commaIdx + 1);
  }
  return raw;
}

/**
 * Downscales (longer side <= MAX_DIMENSION) and re-encodes a picked photo as JPEG so it stays
 * under the AI (2 MB) and Storage (1 MB) limits. Falls back to the picker's own data on failure.
 */
export async function prepareMealPhoto(asset: {
  uri: string;
  width?: number;
  height?: number;
  base64?: string | null;
  mimeType?: string;
}): Promise<{ uri: string; base64: string; mimeType: 'image/jpeg' }> {
  try {
    const { MAX_DIMENSION, JPEG_QUALITY } = AI_CONFIG.IMAGE;
    const { width, height } = asset;
    const context = ImageManipulator.manipulate(asset.uri);
    let image;
    if (width && height && Math.max(width, height) > MAX_DIMENSION) {
      context.resize(width >= height ? { width: MAX_DIMENSION } : { height: MAX_DIMENSION });
    }
    let out;
    try {
      image = await context.renderAsync();
      out = await image.saveAsync({
        format: SaveFormat.JPEG,
        compress: JPEG_QUALITY,
        base64: true,
      });
    } finally {
      // Free the native bitmaps; a release error must not mask the result
      try {
        image?.release();
        context.release();
      } catch {}
    }
    if (!out.base64) throw new Error('no base64');
    return { uri: out.uri, base64: out.base64, mimeType: 'image/jpeg' };
  } catch (err) {
    if (!asset.base64) throw err;
    return { uri: asset.uri, base64: asset.base64, mimeType: 'image/jpeg' };
  }
}

export const mealPhotoService = {
  /**
   * Sandboxed file path of a meal's photo.
   */
  getLocalMealPhotoPath(mealId: string): string {
    return `${MEALS_DIR}${mealId}.jpg`;
  },

  /**
   * Saves a meal photo (base64 or a local file URI) into the app's document directory, so it
   * survives the gallery photo being deleted and the OS clearing the cache. Returns the file URI.
   */
  async saveMealPhotoLocally(mealId: string, base64OrUri: string): Promise<string> {
    if (!FileSystem.documentDirectory) {
      // In web or fallback environments without documentDirectory, return input URI as-is
      return base64OrUri;
    }

    await ensureMealsDirectoryAsync();
    const destinationPath = this.getLocalMealPhotoPath(mealId);

    if (base64OrUri.startsWith('file://') || base64OrUri.startsWith('content://')) {
      // Copy from temporary cache or gallery picker into sandboxed document directory
      await FileSystem.copyAsync({
        from: base64OrUri,
        to: destinationPath,
      });
    } else {
      // Write pure Base64 data directly to disk
      const cleanBase64 = cleanBase64Data(base64OrUri);
      await FileSystem.writeAsStringAsync(destinationPath, cleanBase64, {
        encoding: FileSystem.EncodingType.Base64,
      });
    }

    return destinationPath;
  },

  /**
   * Uploads to users/{userId}/meals/{mealId}.jpg. Only a signed-in, non-anonymous user whose uid
   * matches `userId` uploads (storage.rules enforce the same). Returns the download URL, or null
   * when skipped or failed.
   */
  async uploadMealPhoto(
    userId: string,
    mealId: string,
    base64Data: string
  ): Promise<string | null> {
    const currentUser = auth.currentUser;
    if (!currentUser || currentUser.uid !== userId || currentUser.isAnonymous) {
      return null;
    }

    try {
      const cleanBase64 = cleanBase64Data(base64Data);
      const storageRef = ref(storage, `users/${userId}/meals/${mealId}.jpg`);

      await uploadString(storageRef, cleanBase64, 'base64', {
        contentType: 'image/jpeg',
      });

      const downloadUrl = await getDownloadURL(storageRef);
      return downloadUrl;
    } catch {
      // Return null on failure (e.g., offline) - local photo remains safe in document directory
      return null;
    }
  },

  /**
   * Deletes a meal photo from both local sandboxed storage and Firebase Storage.
   */
  async deleteMealPhoto(userId?: string | null, mealId?: string | null): Promise<void> {
    if (!mealId) return;

    if (FileSystem.documentDirectory) {
      try {
        const localPath = this.getLocalMealPhotoPath(mealId);
        const info = await FileSystem.getInfoAsync(localPath);
        if (info.exists) {
          await FileSystem.deleteAsync(localPath, { idempotent: true });
        }
      } catch {
        // Best effort: a stale local file is pruned later
      }
    }

    const currentUser = auth.currentUser;
    if (userId && currentUser && currentUser.uid === userId && !currentUser.isAnonymous) {
      try {
        const storageRef = ref(storage, `users/${userId}/meals/${mealId}.jpg`);
        await deleteObject(storageRef);
      } catch {
        // Silently ignore if already removed remotely
      }
    }
  },

  /** Deletes local files under MEALS_DIR (e.g. on account deletion); ignores other paths and errors. */
  async deleteLocalPhotos(uris: string[]): Promise<void> {
    if (!FileSystem.documentDirectory) return;
    await Promise.all(
      uris
        .filter(u => typeof u === 'string' && u.startsWith(MEALS_DIR))
        .map(u => FileSystem.deleteAsync(u, { idempotent: true }).catch(() => {}))
    );
  },

  /**
   * Deletes every photo under the user's Storage folder (account deletion), from the client.
   */
  async deleteAllUserPhotos(userId?: string | null): Promise<void> {
    if (!userId) return;
    const currentUser = auth.currentUser;
    if (!currentUser || currentUser.uid !== userId || currentUser.isAnonymous) {
      return;
    }

    try {
      const folderRef = ref(storage, `users/${userId}/meals`);
      const res = await listAll(folderRef);
      if (res && res.items && res.items.length > 0) {
        await Promise.all(res.items.map(item => deleteObject(item)));
      }
    } catch {
      // Silently ignore if folder does not exist or list fails
    }
  },

  /**
   * Deletes local meal photos older than `maxAgeDays` (default 30) to cap device storage.
   * Returns the number of files removed.
   */
  async pruneOldLocalPhotos(maxAgeDays: number = 30): Promise<number> {
    if (!FileSystem.documentDirectory) return 0;

    let prunedCount = 0;
    try {
      const dirInfo = await FileSystem.getInfoAsync(MEALS_DIR);
      if (!dirInfo.exists) return 0;

      const fileNames = await FileSystem.readDirectoryAsync(MEALS_DIR);
      const cutoffTime = Date.now() - maxAgeDays * 24 * 60 * 60 * 1000;

      for (const fileName of fileNames) {
        if (!fileName.endsWith('.jpg')) continue;

        let fileTimestamp: number | null = null;
        if (fileName.startsWith('meal_')) {
          const rawNum = fileName.replace('meal_', '').replace('.jpg', '');
          const parsed = Number(rawNum);
          if (!isNaN(parsed) && parsed > 0) {
            fileTimestamp = parsed;
          }
        }

        const filePath = `${MEALS_DIR}${fileName}`;

        // If we extracted a timestamp and it's older than cutoff, prune
        if (fileTimestamp && fileTimestamp < cutoffTime) {
          await FileSystem.deleteAsync(filePath, { idempotent: true });
          prunedCount++;
          continue;
        }

        // Fallback: check OS file modificationTime if available
        const fileInfo = await FileSystem.getInfoAsync(filePath);
        if (
          fileInfo.exists &&
          (fileInfo as any).modificationTime &&
          (fileInfo as any).modificationTime * 1000 < cutoffTime
        ) {
          await FileSystem.deleteAsync(filePath, { idempotent: true });
          prunedCount++;
        }
      }
    } catch {
      // Silently ignore pruning errors
    }

    return prunedCount;
  },
};

