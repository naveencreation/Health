import { auth } from '@/services/firebase';
import { isSyncableUid } from '@/services/sync/canSync';

/**
 * The uid Ria's chat docs may be written under, or null when they stay on the device: guests
 * (including anonymous Firebase sessions) and `demo_` users never sync, and the requested user
 * must be the one signed in to Firebase (this also covers the moment before auth restores its
 * session).
 */
export function cloudUidFor(userId?: string): string | null {
  const current = auth.currentUser;
  const signedIn = current?.uid;
  if (!current || !signedIn || current.isAnonymous) return null;
  const uid = userId || signedIn;
  if (!isSyncableUid(uid) || uid !== signedIn) return null;
  return uid;
}
