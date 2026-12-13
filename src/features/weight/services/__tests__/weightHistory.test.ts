import type { DailyLog } from '@/types';
import { legacyWeightEntryId } from '@/services/logs/logMutations';
import {
  formatGap,
  formatMonthKey,
  groupWeightRowsByMonth,
  weightHistoryRows,
  type WeightHistoryRow,
} from '../weightHistory';

const day = (date: string, extra: Partial<DailyLog>): DailyLog => ({
  date,
  meals: [],
  waterMl: 0,
  steps: 0,
  activities: [],
  ...extra,
});

const at = (date: string, hour: number) =>
  new Date(`${date}T${String(hour).padStart(2, '0')}:00:00`).toISOString();

describe('weightHistoryRows', () => {
  test('sorts newest first, by time within a day, with deltas against the older row', () => {
    const logs = {
      '2026-11-01': day('2026-11-01', {
        weightKg: 81,
        weightEntries: [{ id: 'a', weightKg: 81, loggedAt: at('2026-11-01', 8) }],
      }),
      '2026-11-02': day('2026-11-02', {
        weightKg: 80.2,
        weightEntries: [
          { id: 'c', weightKg: 80.2, loggedAt: at('2026-11-02', 20) },
          { id: 'b', weightKg: 80.8, loggedAt: at('2026-11-02', 7) },
        ],
      }),
    };
    const rows = weightHistoryRows(logs, 84);
    expect(rows.map(r => r.id)).toEqual(['c', 'b', 'a']);
    expect(rows.map(r => r.deltaKg)).toEqual([-0.6, -0.2, -3]);
    expect(rows.map(r => r.isFirstEver)).toEqual([false, false, true]);
  });

  test('the oldest row has no delta without a start weight', () => {
    const logs = {
      '2026-11-01': day('2026-11-01', {
        weightEntries: [{ id: 'a', weightKg: 81, loggedAt: at('2026-11-01', 8) }],
      }),
    };
    expect(weightHistoryRows(logs)[0].deltaKg).toBe(0);
  });

  test('a day with only weightKg shows one legacy row with the id the reducers know', () => {
    const rows = weightHistoryRows({ '2026-11-03': day('2026-11-03', { weightKg: 79 }) }, 80);
    expect(rows).toEqual([
      expect.objectContaining({
        id: legacyWeightEntryId('2026-11-03'),
        weightKg: 79,
        deltaKg: -1,
        loggedAt: at('2026-11-03', 8),
      }),
    ]);
  });

  test('skips days without a weight', () => {
    expect(weightHistoryRows({ '2026-11-03': day('2026-11-03', {}) })).toEqual([]);
  });
});

const row = (
  id: string,
  date: string,
  weightKg: number,
  deltaKg: number,
  isFirstEver = false
): WeightHistoryRow => ({ id, date, weightKg, deltaKg, isFirstEver });

describe('daysSincePrevious', () => {
  test('counts whole days to the older weigh-in, 0 on the same day, undefined for the oldest', () => {
    const w = (id: string, date: string, kg: number) =>
      day(date, {
        weightKg: kg,
        weightEntries: [{ id, weightKg: kg, loggedAt: at(date, 9) }],
      });
    const logs = {
      '2026-11-01': w('a', '2026-11-01', 81),
      '2026-11-04': w('b', '2026-11-04', 80),
      '2026-11-18': w('c', '2026-11-18', 79),
      '2026-11-19': day('2026-11-19', {
        weightEntries: [
          { id: 'e', weightKg: 78, loggedAt: at('2026-11-19', 20) },
          { id: 'd', weightKg: 78.5, loggedAt: at('2026-11-19', 7) },
        ],
      }),
    };
    const rows = weightHistoryRows(logs);
    expect(rows.map(r => [r.id, r.daysSincePrevious])).toEqual([
      ['e', 0],
      ['d', 1],
      ['c', 14],
      ['b', 3],
      ['a', undefined],
    ]);
  });
});

describe('formatGap', () => {
  test('words the wait', () => {
    expect(formatGap(0)).toBe('same day');
    expect(formatGap(1)).toBe('in 1 day');
    expect(formatGap(6)).toBe('in 6 days');
    expect(formatGap(14)).toBe('in 2 weeks');
    expect(formatGap(30)).toBe('in 4 weeks');
    expect(formatGap(60)).toBe('in 2 months');
    expect(formatGap(200)).toBe('in 7 months');
  });
});

describe('groupWeightRowsByMonth', () => {
  test('groups newest first across months with the latest weight', () => {
    const rows = [
      row('d', '2026-12-02', 78, -1),
      row('c', '2026-11-20', 79, -0.5),
      row('b', '2026-11-02', 79.5, -0.5),
      row('a', '2026-10-30', 80, -4, true),
    ];
    const groups = groupWeightRowsByMonth(rows);
    expect(groups.map(g => [g.monthKey, g.entries.map(e => e.id), g.latestKg])).toEqual([
      ['2026-12', ['d'], 78],
      ['2026-11', ['c', 'b'], 79],
      ['2026-10', ['a'], 80],
    ]);
  });

  test('the change is newest minus the weigh-in before the month', () => {
    const groups = groupWeightRowsByMonth([
      row('c', '2026-11-20', 79, -0.5),
      row('b', '2026-11-02', 79.5, -0.5),
      row('a', '2026-10-30', 80, 0, true),
    ]);
    expect(groups[0].changeKg).toBe(-1);
  });

  test('a month with the first-ever weigh-in ignores its start-weight delta', () => {
    const groups = groupWeightRowsByMonth([
      row('b', '2026-10-30', 79, -1),
      row('a', '2026-10-02', 80, -4, true),
    ]);
    expect(groups[0].changeKg).toBe(-1);
    expect(groupWeightRowsByMonth([row('a', '2026-10-02', 80, -4, true)])[0].changeKg).toBe(0);
  });
});

describe('formatMonthKey', () => {
  test('uses the month name', () => {
    expect(formatMonthKey('2026-12')).toBe('December 2026');
    expect(formatMonthKey('bad')).toBe('bad');
  });
});
