import {
  chunksAsDays,
  dailyDaysFor,
  datesOfMonth,
  monthWeekChunks,
  personalRecordsInDates,
  sessionsPerGroup,
  yearCoverageLabel,
} from '../periodBreakdown';

describe('monthWeekChunks', () => {
  it('splits a 30-day month as the design: 1–7 ... 29–30', () => {
    const c = monthWeekChunks(datesOfMonth(2026, 10));
    expect(c.map(x => x.label)).toEqual(['1–7', '8–14', '15–21', '22–28', '29–30']);
    expect(c[0].tooltip).toBe('1–7 Nov');
    expect(c[4].dates).toEqual(['2026-11-29', '2026-11-30']);
  });
  it('gives four chunks for February and a lone label for a single last day', () => {
    expect(monthWeekChunks(datesOfMonth(2026, 1))).toHaveLength(4);
    const leap = monthWeekChunks(datesOfMonth(2028, 1));
    expect(leap.map(x => x.label)).toEqual(['1–7', '8–14', '15–21', '22–28', '29']);
    expect(leap[4].tooltip).toBe('29 Feb');
    expect(monthWeekChunks(datesOfMonth(2026, 0))[4].label).toBe('29–31');
  });
  it('turns chunks into grouped chart buckets', () => {
    const days = chunksAsDays(monthWeekChunks(datesOfMonth(2026, 10)));
    expect(days).toHaveLength(5);
    expect(days[1].monthDates).toHaveLength(7);
    expect(days[1].dateStr).toBe('2026-11-08');
  });
});

describe('dailyDaysFor', () => {
  it('carries each log on its own bucket', () => {
    const logs: any = { '2026-01-02': { steps: 5 } };
    const days = dailyDaysFor(['2026-01-01', '2026-01-02'], logs);
    expect(days[0].log).toBeUndefined();
    expect(days[1].log).toEqual({ steps: 5 });
    expect(days[1].dayNum).toBe(2);
  });
});

describe('sessions and personal records', () => {
  const sessions = [
    { date: '2026-11-02', prCount: 2 },
    { date: '2026-11-09', prCount: 1 },
    { date: '2026-11-10', prCount: 0, prRecords: [1, 2, 3] },
    { date: '2026-11-11', deleted: true, prCount: 9 },
    { date: '2026-12-01', prRecords: [1] },
  ];
  it('counts sessions per group, skipping deleted ones', () => {
    const groups = monthWeekChunks(datesOfMonth(2026, 10)).map(c => c.dates);
    expect(sessionsPerGroup(sessions, groups)).toEqual([1, 2, 0, 0, 0]);
  });
  it('adds up personal records in range, falling back to prRecords', () => {
    expect(personalRecordsInDates(sessions, datesOfMonth(2026, 10))).toBe(3);
    expect(personalRecordsInDates(sessions, datesOfMonth(2026, 11))).toBe(1);
    expect(personalRecordsInDates(sessions, [])).toBe(0);
  });
});

describe('yearCoverageLabel', () => {
  it('reads year to date for the current year only', () => {
    expect(yearCoverageLabel(2026, '2026-12-13')).toBe('1 Jan – 13 Dec · Year to date');
    expect(yearCoverageLabel(2025, '2026-12-13')).toBe('1 Jan – 31 Dec');
  });
});
