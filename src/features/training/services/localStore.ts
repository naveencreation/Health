import { ScopedStorage } from '@/services/storage/scopedStorage';

/**
 * Tiny per-user, phone-only store used by the Training profile extras (notes, gym pass, circuits,
 * recovery, local prefs). Everything lives in ScopedStorage (`@calori_<uid>_<base>`), is never
 * synced, and is erased with the account by `eraseUserLocalData` (clearUserScope). Module
 * singletons so every mounted screen sees the same data.
 */
export interface LocalStore<T> {
  readonly base: string;
  get(uid?: string): T;
  isLoaded(uid?: string): boolean;
  load(uid?: string): Promise<void>;
  update(uid: string | undefined, updater: (cur: T) => T): void;
  subscribe(listener: () => void): () => void;
  /** Test helper: forget the in-memory cache. */
  resetCache(): void;
}

const keyOf = (uid?: string): string => uid || 'guest';

export function createLocalStore<T>(
  base: string,
  defaults: () => T,
  normalize: (raw: unknown) => T
): LocalStore<T> {
  const data = new Map<string, T>();
  const loading = new Map<string, Promise<void>>();
  const listeners = new Set<() => void>();
  const EMPTY = defaults();
  const emit = () => listeners.forEach(l => l());

  const store: LocalStore<T> = {
    base,
    get: uid => data.get(keyOf(uid)) ?? EMPTY,
    isLoaded: uid => data.has(keyOf(uid)),
    async load(uid) {
      const k = keyOf(uid);
      if (data.has(k)) return;
      const pending = loading.get(k);
      if (pending) return pending;
      const p = (async () => {
        const raw = await ScopedStorage.getItem<unknown>(base, k, null);
        // A write that raced the load wins over the stored value
        if (!data.has(k)) data.set(k, normalize(raw));
        emit();
      })().finally(() => loading.delete(k));
      loading.set(k, p);
      return p;
    },
    update(uid, updater) {
      const k = keyOf(uid);
      const apply = () => {
        const next = updater(data.get(k) ?? defaults());
        data.set(k, next);
        emit();
        void ScopedStorage.setItem(base, next, k);
      };
      // Never build on defaults before the stored data has been read
      if (data.has(k)) apply();
      else void store.load(uid).then(apply, apply);
    },
    subscribe(l) {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
    resetCache() {
      data.clear();
      loading.clear();
      emit();
    },
  };
  return store;
}

let idSeq = 0;
export const newLocalId = (prefix: string): string =>
  `${prefix}_${Date.now().toString(36)}${(idSeq++).toString(36)}`;
