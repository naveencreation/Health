import { LogSync } from '../logSync';
import type { DailyLog } from '@/types';

const log = (date: string, waterMl = 0): DailyLog => ({
  date,
  meals: [],
  waterMl,
  steps: 0,
  activities: [],
});

function setup(opts: { uid?: string | null; failWrites?: boolean } = {}) {
  const state = { uid: opts.uid === undefined ? 'u1' : opts.uid, fail: !!opts.failWrites };
  const writes: string[] = [];
  const persisted: string[][] = [];
  const sync = new LogSync({
    getSyncUid: () => state.uid,
    writeDay: async (_uid, date) => {
      if (state.fail) throw new Error('offline');
      writes.push(date);
    },
    persistPending: async (_uid, dates) => {
      persisted.push(dates);
    },
  });
  return { sync, state, writes, persisted };
}

describe('LogSync', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('uploads changed dates after the 1s debounce, once', async () => {
    const { sync, writes } = setup();
    sync.update({ a: log('a', 1) });
    expect(writes).toEqual([]);
    await jest.advanceTimersByTimeAsync(1000);
    expect(writes).toEqual(['a']);
    await sync.flush();
    expect(writes).toEqual(['a']); // unchanged: nothing re-sent
  });

  it('a failed write stays pending and is retried by the next flush', async () => {
    const { sync, state, writes } = setup({ failWrites: true });
    sync.update({ a: log('a', 1) });
    expect(sync.pendingDates.has('a')).toBe(true);
    expect(await sync.flush()).toBe(false);
    expect(sync.pendingDates.has('a')).toBe(true);
    state.fail = false;
    expect(await sync.flush()).toBe(true);
    expect(writes).toEqual(['a']);
    expect(sync.pendingDates.has('a')).toBe(false);
  });

  it('writes nothing while the gate is closed, and does not queue', async () => {
    const { sync, writes } = setup({ uid: null });
    sync.update({ a: log('a', 1) });
    expect(sync.pendingDates.size).toBe(0);
    expect(await sync.flush()).toBe(true);
    expect(writes).toEqual([]);
  });

  it('reports false while the gate is closed and dates are still queued', async () => {
    const { sync, state } = setup();
    sync.update({ a: log('a', 1) });
    state.uid = null; // hydrating, or hydration failed
    expect(await sync.flush()).toBe(false);
    sync.beginHydration('u1', []);
    expect(await sync.flush()).toBe(true);
  });

  it('persists the queue when dates are queued and again when they land', async () => {
    const { sync, persisted } = setup();
    sync.update({ a: log('a', 1) });
    expect(persisted[0]).toEqual(['a']);
    await sync.flush();
    expect(persisted[persisted.length - 1]).toEqual([]);
  });

  it('dates matching their cloud copy after hydration are not re-uploaded', async () => {
    const { sync, writes } = setup();
    const cloud = { a: log('a', 1) };
    sync.beginHydration('u1', []);
    sync.markSyncedFromCloud({ a: cloud.a }, cloud);
    sync.update({ a: cloud.a, b: log('b', 2) });
    await sync.flush();
    expect(writes).toEqual(['b']);
  });

  it('cancel stops a scheduled flush', async () => {
    const { sync, writes } = setup();
    sync.update({ a: log('a', 1) });
    sync.cancel();
    await jest.advanceTimersByTimeAsync(2000);
    expect(writes).toEqual([]);
  });

  it('reset drops the in-memory queue so a later signed-out flush counts as synced', async () => {
    const { sync, state, persisted } = setup();
    sync.beginHydration('u1', []);
    state.fail = true;
    sync.update({ a: log('a', 1) });
    expect(await sync.flush()).toBe(false);

    state.uid = null; // signed out
    expect(await sync.flush()).toBe(false); // the stale queue would warn on a guest logout
    sync.reset();
    expect(sync.pendingDates.size).toBe(0);
    expect(await sync.flush()).toBe(true);
    expect(persisted[persisted.length - 1]).toEqual(['a']); // the user's own queue stays persisted
  });
});
