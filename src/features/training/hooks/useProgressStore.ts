import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { useAuth } from '@/context';
import { getProgressState, loadProgress, subscribeProgress } from '../services/progressStore';

/** The signed-in user's local Progress data (photos, measurements, prefs); `uid` scopes writes. */
export function useProgressStore() {
  const { currentUser } = useAuth();
  const uid = currentUser && !currentUser.isGuest ? currentUser.id : 'guest';
  useEffect(() => {
    void loadProgress(uid);
  }, [uid]);
  const state = useSyncExternalStore(
    subscribeProgress,
    () => getProgressState(uid),
    () => getProgressState(uid)
  );
  return useMemo(() => ({ uid, ...state }), [uid, state]);
}
