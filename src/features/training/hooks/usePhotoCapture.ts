import { useCallback, useState } from 'react';
import { Alert } from 'react-native';
import { pickProgressPhoto, saveProgressImage } from '@/services/storage/progressMedia';
import { newId } from '../services/progressStore';

/** Picks a photo (camera or gallery) and copies it into the user's progress folder on the phone. */
export function usePhotoCapture(uid: string) {
  const [busy, setBusy] = useState(false);
  const capture = useCallback(
    async (source: 'camera' | 'library'): Promise<string | null> => {
      setBusy(true);
      try {
        const r = await pickProgressPhoto(source);
        if (r.status === 'denied') {
          Alert.alert(
            'Camera is off',
            'Allow camera access in your phone settings, or pick a photo from the gallery.'
          );
          return null;
        }
        if (r.status === 'error') {
          Alert.alert('Could not open it', 'Try again, or pick a photo from the gallery.');
          return null;
        }
        if (r.status !== 'ok') return null;
        return await saveProgressImage(uid, r.uri, newId('img'));
      } catch {
        Alert.alert(
          'Could not save the photo',
          'There may not be enough storage left on the phone.'
        );
        return null;
      } finally {
        setBusy(false);
      }
    },
    [uid]
  );
  return { capture, busy };
}
