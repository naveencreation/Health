import type { DailyLog } from '@/types';
import { legacyWeightEntryId } from '@/services/logs/logMutations';
import { groupWeightRowsByDate, weightHistoryRows } from '../weightHistory';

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

describe('groupWeightRowsByDate', () => {
  test('groups rows by day and keeps the order', () => {
    const rows = [
      { id: 'c', date: '2026-11-02', weightKg: 80, deltaKg: 0, isFirstEver: false },
      { id: 'b', date: '2026-11-02', weightKg: 80, deltaKg: 0, isFirstEver: false },
      { id: 'a', date: '2026-11-01', weightKg: 80, deltaKg: 0, isFirstEver: false },
    ];
    const groups = groupWeightRowsByDate(rows);
    expect(groups.map(g => [g.dateStr, g.entries.map(e => e.id)])).toEqual([
      ['2026-11-02', ['c', 'b']],
      ['2026-11-01', ['a']],
    ]);
  });
});
