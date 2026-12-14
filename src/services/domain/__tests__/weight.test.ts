import {
  currentWeightKg,
  latestWeighIn,
  startWeightKg,
  weighInDiffersFromProfile,
  weighInsNewestFirst,
} from '../weight';
import type { DailyLog } from '@/types';

const log = (extra: Partial<DailyLog>): DailyLog =>
  ({ meals: [], activities: [], ...extra }) as unknown as DailyLog;

describe('weight domain', () => {
  const logs = {
    '2026-10-01': log({
      weightKg: 87,
      weightEntries: [
        { id: 'a', weightKg: 88, loggedAt: '2026-10-01T07:00:00Z' },
        { id: 'b', weightKg: 87, loggedAt: '2026-10-01T09:00:00Z' },
      ],
    }),
    '2026-09-30': log({ weightKg: 81 }),
    '2026-10-02': log({}),
  };

  it('returns null when nothing is logged', () => {
    expect(latestWeighIn({})).toBeNull();
    expect(latestWeighIn(undefined)).toBeNull();
  });

  it('picks the latest date, then the latest time', () => {
    expect(latestWeighIn(logs)).toEqual({ kg: 87, date: '2026-10-01', loggedAt: '2026-10-01T09:00:00Z' });
  });

  it('keeps the logged time, and leaves it off legacy weightKg-only days', () => {
    const all = weighInsNewestFirst(logs);
    expect(all[1]).toEqual({ kg: 88, date: '2026-10-01', loggedAt: '2026-10-01T07:00:00Z' });
    expect(all[2]).toEqual({ kg: 81, date: '2026-09-30' });
  });

  it('counts legacy weightKg-only days and orders newest first', () => {
    expect(weighInsNewestFirst(logs).map(w => w.kg)).toEqual([87, 88, 81]);
  });

  it('ignores weigh-ins dated after today', () => {
    const withFuture = { ...logs, '2026-10-05': log({ weightKg: 70 }) };
    expect(weighInsNewestFirst(withFuture, '2026-10-02').map(w => w.kg)).toEqual([87, 88, 81]);
    expect(latestWeighIn(withFuture, '2026-10-02')).toEqual({ kg: 87, date: '2026-10-01', loggedAt: '2026-10-01T09:00:00Z' });
    // default cut-off is the real today, so a far-future entry never wins
    const far = { ...logs, '2999-01-01': log({ weightKg: 1 }) };
    expect(latestWeighIn(far)).toEqual({ kg: 87, date: '2026-10-01', loggedAt: '2026-10-01T09:00:00Z' });
  });

  it('currentWeightKg falls back to the profile weight', () => {
    expect(currentWeightKg(logs, { currentWeightKg: 95 })).toBe(87);
    expect(currentWeightKg({}, { currentWeightKg: 95 })).toBe(95);
  });

  it('flags a 0.1 kg or larger difference', () => {
    expect(weighInDiffersFromProfile({ kg: 87, date: 'd' }, 95)).toBe(true);
    expect(weighInDiffersFromProfile({ kg: 95.05, date: 'd' }, 95)).toBe(false);
    expect(weighInDiffersFromProfile(null, 95)).toBe(false);
  });

  it('start weight prefers the explicit start, then the first log, then the profile', () => {
    expect(startWeightKg(logs, { startWeightKg: 90, currentWeightKg: 95 })).toBe(90);
    expect(startWeightKg(logs, { currentWeightKg: 95 })).toBe(81);
    expect(startWeightKg({}, { currentWeightKg: 95 })).toBe(95);
  });
});
