import { findLastSavedAt, formatLastSaved } from '../lastSaved';
import type { DailyLog } from '@/types';

const log = (over: Partial<DailyLog>): DailyLog => ({
  date: '2026-12-13',
  meals: [],
  waterMl: 0,
  steps: 0,
  activities: [],
  ...over,
});

const NOW = new Date(2026, 11, 14, 12, 0).getTime();

describe('findLastSavedAt', () => {
  it('returns null when nothing carries a timestamp', () => {
    expect(findLastSavedAt({})).toBeNull();
    expect(findLastSavedAt({ a: log({ steps: 4000 }) }, NOW)).toBeNull();
  });

  it('picks the newest timestamp across every entry kind', () => {
    const water = new Date(2026, 11, 13, 20, 40).toISOString();
    const meal = new Date(2026, 11, 13, 9, 0).toISOString();
    const weight = new Date(2026, 11, 12, 7, 0).toISOString();
    const logs = {
      '2026-12-12': log({
        weightEntries: [{ id: 'w', weightKg: 80, loggedAt: weight }],
      }),
      '2026-12-13': log({
        meals: [{ loggedAt: meal } as any],
        waterEntries: [{ id: 'x', amountMl: 250, beverageType: 'water', loggedAt: water }],
      }),
    };
    expect(findLastSavedAt(logs, NOW)?.toISOString()).toBe(water);
  });

  it('ignores future and synthetic entries and bad values', () => {
    const ok = new Date(2026, 11, 10, 8, 0).toISOString();
    const logs = {
      a: log({
        meals: [
          { loggedAt: ok } as any,
          { loggedAt: new Date(2027, 0, 1).toISOString() } as any,
          { loggedAt: 'nope' } as any,
        ],
        stepEntries: [
          {
            id: 's',
            steps: 1,
            durationMinutes: 1,
            caloriesBurned: 1,
            distanceKm: 1,
            source: 'synthetic',
            loggedAt: new Date(2026, 11, 14, 11, 0).toISOString(),
          },
        ],
      }),
    };
    expect(findLastSavedAt(logs, NOW)?.toISOString()).toBe(ok);
  });
});

describe('formatLastSaved', () => {
  it('prints the day, short month and 12-hour time', () => {
    expect(formatLastSaved(new Date(2026, 11, 13, 20, 40))).toBe('13 Dec, 8:40 PM');
    expect(formatLastSaved(new Date(2026, 0, 2, 0, 5))).toBe('2 Jan, 12:05 AM');
  });
});
