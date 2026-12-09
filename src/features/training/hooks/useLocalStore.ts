import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { useAuth } from '@/context';
import type { LocalStore } from '../services/localStore';

/**
 * Reads one phone-only Training store for the signed-in user (or the guest). `update` writes
 * through to ScopedStorage; `loaded` is false until the first read finishes.
 */
export function useLocalStore<T>(store: LocalStore<T>) {
  const { currentUser } = useAuth();
  const uid = currentUser && !currentUser.isGuest ? currentUser.id : 'guest';
  useEffect(() => {
    void store.load(uid);
  }, [store, uid]);
  const data = useSyncExternalStore(
    store.subscribe,
    () => store.get(uid),
    () => store.get(uid)
  );
  const loaded = useSyncExternalStore(
    store.subscribe,
    () => store.isLoaded(uid),
    () => store.isLoaded(uid)
  );
  return useMemo(
    () => ({
      uid,
      data,
      loaded,
      update: (updater: (cur: T) => T) => store.update(uid, updater),
    }),
    [uid, data, loaded, store]
  );
}
