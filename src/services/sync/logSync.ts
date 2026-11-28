import type { DailyLog } from '@/types';

type Logs = Record<string, DailyLog>;

// Logs are immutable per state, so caching by identity skips re-stringifying unchanged dates
const serializedLogCache = new WeakMap<object, string>();
export function serializeLog(log: DailyLog | undefined): string {
  if (!log) return JSON.stringify(log);
  let s = serializedLogCache.get(log);
  if (s === undefined) {
    s = JSON.stringify(log);
    serializedLogCache.set(log, s);
  }
  return s;
}

export interface LogSyncDeps {
  /**
   * The uid to write under, or null when any gate says not now: logging out, hydrating, not a
   * syncable user (canSync), or hydration for the Firebase uid has not finished. The caller owns
   * those flags; the engine only asks.
   */
  getSyncUid(): string | null;
  /** One Firestore merge write for one day. Rejects on failure. */
  writeDay(uid: string, date: string, log: DailyLog): Promise<void>;
  /** Persists the unsent dates so a restart cannot drop them. */
  persistPending(uid: string, dates: string[]): Promise<void>;
  /** Defaults to 1000. */
  debounceMs?: number;
}

/**
 * Debounced upload of changed daily logs: a queue of dates not yet confirmed in Firestore, the
 * serialized copy last confirmed per date, and a flush that writes every date that differs.
 * A failed write leaves its date queued (and un-confirmed), so the next flush retries it.
 */
export class LogSync {
  private lastSynced: Record<string, string> = {};
  private pending = new Set<string>();
  private pendingUid: string | null = null;
  private latest: Logs = {};
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor(private readonly deps: LogSyncDeps) {}

  /** Starts hydration for `uid`: loads the persisted unsent dates and forgets confirmed copies. */
  beginHydration(uid: string, storedPending: string[]) {
    this.pending = new Set(storedPending);
    this.pendingUid = uid;
    this.lastSynced = {};
  }

  /** Dates with local edits the cloud never received. */
  get pendingDates(): ReadonlySet<string> {
    return this.pending;
  }

  /** Queues dates (edits made before hydration finished) and persists the queue. */
  addPending(uid: string, dates: Iterable<string>) {
    for (const d of dates) this.pending.add(d);
    this.deps.persistPending(uid, [...this.pending]).catch(() => {});
  }

  /** After a merge: dates identical to their cloud copy are already synced, the rest upload. */
  markSyncedFromCloud(merged: Logs, cloud: Logs) {
    for (const [date, cloudLog] of Object.entries(cloud)) {
      const serialized = serializeLog(merged[date]);
      if (!this.pending.has(date) && serialized === JSON.stringify(cloudLog)) {
        this.lastSynced[date] = serialized;
      }
    }
  }

  /** Forget what the cloud holds, so every date uploads (guest data moving to a new account). */
  forgetSynced() {
    this.lastSynced = {};
  }

  /** Call whenever the logs change: records unsent dates now, then (re)starts the debounce. */
  update(logs: Logs) {
    if (this.timer) clearTimeout(this.timer);
    this.latest = logs;

    // Record unsent dates now (not in the debounce) so a kill within the window keeps them
    const uid = this.deps.getSyncUid();
    if (uid) {
      if (this.pendingUid !== uid) {
        this.pending = new Set();
        this.pendingUid = uid;
      }
      let added = false;
      for (const date of Object.keys(logs)) {
        if (this.lastSynced[date] !== serializeLog(logs[date]) && !this.pending.has(date)) {
          this.pending.add(date);
          added = true;
        }
      }
      if (added) this.deps.persistPending(uid, [...this.pending]).catch(() => {});
    }

    this.timer = setTimeout(() => {
      this.flush();
    }, this.deps.debounceMs ?? 1000);
  }

  /**
   * Drops the in-memory queue and confirmed copies (a forced logout). The signed-out user's
   * persisted queue is untouched, so their next sign-in still uploads the dates.
   */
  reset() {
    this.cancel();
    this.pending = new Set();
    this.pendingUid = null;
    this.lastSynced = {};
    this.latest = {};
  }

  /** Stops a scheduled flush (logout, account deletion). */
  cancel() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  /**
   * Writes every date that differs from the last confirmed copy; true when all landed. While the
   * gate is closed (hydrating, failed hydration) nothing is written, so it is true only when no
   * date is waiting.
   */
  flush = async (): Promise<boolean> => {
    const uid = this.deps.getSyncUid();
    if (!uid) return this.pending.size === 0;
    const logs = this.latest;
    const dates = Object.keys(logs).filter(d => this.lastSynced[d] !== serializeLog(logs[d]));

    const results = await Promise.all(
      dates.map(async date => {
        const log = logs[date];
        if (!log) return true;
        try {
          await this.deps.writeDay(uid, date, log);
          this.lastSynced[date] = serializeLog(log);
          return true;
        } catch (err) {
          if (__DEV__) console.warn('dailyLogs setDoc error:', err);
          return false;
        }
      })
    );

    if (this.pendingUid === uid) {
      let removed = false;
      dates.forEach((date, i) => {
        // A date edited again during the write stays pending
        const synced = results[i] && serializeLog(this.latest[date]) === this.lastSynced[date];
        if (synced && this.pending.delete(date)) removed = true;
      });
      if (removed) this.deps.persistPending(uid, [...this.pending]).catch(() => {});
    }
    return results.every(Boolean);
  };
}
