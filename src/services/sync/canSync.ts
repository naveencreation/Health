/**
 * The one rule for "may this user's data be written to the cloud?". Guests (local-only) and
 * `demo_` users never sync. `firebaseUid` is `auth.currentUser?.uid`; without it there is no
 * session to write under. A null `user` with a Firebase uid is allowed: auth restores the
 * session before the app has published its own user object.
 */
export function canSync(
  user: { id: string; isGuest?: boolean } | null | undefined,
  firebaseUid: string | null | undefined
): boolean {
  if (!firebaseUid) return false;
  if (!user) return true;
  return !user.isGuest && !user.id.startsWith('demo_');
}

/** The same rule for code that only has a uid string (Ria memory docs). */
export function isSyncableUid(uid: string | null | undefined): uid is string {
  return !!uid && uid !== 'guest' && !uid.startsWith('demo_');
}
