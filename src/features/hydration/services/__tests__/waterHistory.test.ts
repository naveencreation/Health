import type { DailyLog } from '@/types';
import { isLegacyWaterId, WATER_BALANCE_ID, waterTotalRowId } from '@/services/logs/logMutations';
import { waterHistoryGroups, waterRowsForDay } from '../waterHistory';

const entry = (id: string, amountMl: number) => ({
  id,
  amountMl,
  beverageType: 'water',
  loggedAt: '2026-11-10T09:00:00.000Z',
});

const log = (date: string, waterMl: number, ids: [string, number][] = []): DailyLog => ({
  date,
  meals: [],
  steps: 0,
  activities: [],
  waterMl,
  waterEntries: ids.map(([id, ml]) => entry(id, ml)),
});

describe('waterRowsForDay', () => {
  test('returns the entries as they are when they add up', () => {
    const rows = waterRowsForDay(
      '2026-11-10',
      log('2026-11-10', 500, [
        ['a', 200],
        ['b', 300],
      ])
    );
    expect(rows.map(r => r.id)).toEqual(['a', 'b']);
  });

  test('a total with no entries becomes one synth row that the reducers recognise', () => {
    const rows = waterRowsForDay('2026-11-10', log('2026-11-10', 900));
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ id: waterTotalRowId('2026-11-10'), amountMl: 900 });
    expect(isLegacyWaterId(rows[0].id)).toBe(true);
  });

  test('entries below the total get a balance row for the difference', () => {
    const rows = waterRowsForDay('2026-11-10', log('2026-11-10', 1000, [['a', 250]]));
    expect(rows.map(r => r.id)).toEqual(['a', WATER_BALANCE_ID]);
    expect(rows[1].amountMl).toBe(750);
  });

  test('an empty day has no rows', () => {
    expect(waterRowsForDay('2026-11-10', undefined)).toEqual([]);
    expect(waterRowsForDay('2026-11-10', log('2026-11-10', 0))).toEqual([]);
  });
});

describe('waterHistoryGroups', () => {
  const logs = {
    '2026-11-08': log('2026-11-08', 300, [['a', 300]]),
    '2026-11-09': log('2026-11-09', 0),
    '2026-11-10': log('2026-11-10', 600),
  };

  test('lists days with water newest first and always the selected day', () => {
    const groups = waterHistoryGroups(logs, '2026-11-09');
    expect(groups.map(g => g.dateStr)).toEqual(['2026-11-10', '2026-11-09', '2026-11-08']);
    expect(groups[1].entries).toEqual([]);
    expect(groups[0].totalMl).toBe(600);
  });

  test('leaves out an empty day that is not selected', () => {
    expect(waterHistoryGroups(logs, '2026-11-10').map(g => g.dateStr)).toEqual([
      '2026-11-10',
      '2026-11-08',
    ]);
  });
});
