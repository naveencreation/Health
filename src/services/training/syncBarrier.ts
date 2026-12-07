const blocked = new Set<string>();
const active = new Map<string, number>();
const waiters = new Map<string, Set<() => void>>();

/** True once logout or account erasure has paused sync for `uid`, until the next sign-in. */
export function isTrainingSyncBlocked(uid: string): boolean {
  return blocked.has(uid);
}

export function resumeTrainingSync(uid: string): void {
  if (!uid) return;
  blocked.delete(uid);
}

export function beginTrainingSync(uid: string): (() => void) | null {
  if (!uid || blocked.has(uid)) return null;
  active.set(uid, (active.get(uid) ?? 0) + 1);
  let done = false;
  return () => {
    if (done) return;
    done = true;
    const remaining = (active.get(uid) ?? 1) - 1;
    if (remaining > 0) {
      active.set(uid, remaining);
    } else {
      active.delete(uid);
      const listeners = waiters.get(uid);
      if (listeners) {
        waiters.delete(uid);
        listeners.forEach(resolve => resolve());
      }
    }
  };
}

export async function pauseTrainingSync(uid: string, timeoutMs = 5000): Promise<boolean> {
  if (!uid) return true;
  blocked.add(uid);
  if (!active.has(uid)) return true;
  return new Promise(resolve => {
    const listeners = waiters.get(uid) ?? new Set<() => void>();
    waiters.set(uid, listeners);
    const complete = () => {
      clearTimeout(timer);
      listeners.delete(complete);
      if (listeners.size === 0) waiters.delete(uid);
      resolve(true);
    };
    const timer = setTimeout(() => {
      listeners.delete(complete);
      if (listeners.size === 0) waiters.delete(uid);
      resolve(false);
    }, timeoutMs);
    listeners.add(complete);
  });
}
