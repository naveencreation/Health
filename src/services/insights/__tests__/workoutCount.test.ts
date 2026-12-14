import { countSessionsInDates, countSessionsInRange } from '../workoutCount';

const sessions = [
  { date: '2026-11-15' },
  { date: '2026-11-16' },
  { date: '2026-11-18' },
  { date: '2026-11-18', deleted: true },
  { date: '2026-11-22' },
  { date: '2026-11-23' },
];

describe('countSessionsInRange', () => {
  it('counts sessions on and between the bounds', () => {
    expect(countSessionsInRange(sessions, '2026-11-16', '2026-11-22')).toBe(3);
  });

  it('skips deleted sessions', () => {
    expect(countSessionsInRange(sessions, '2026-11-18', '2026-11-18')).toBe(1);
  });

  it('is 0 for an empty list or range', () => {
    expect(countSessionsInRange([], '2026-11-01', '2026-11-30')).toBe(0);
    expect(countSessionsInRange(sessions, '2026-12-01', '2026-12-31')).toBe(0);
  });
});

describe('countSessionsInDates', () => {
  it('uses the earliest and latest date of the period', () => {
    expect(countSessionsInDates(sessions, ['2026-11-22', '2026-11-16', '2026-11-17'])).toBe(3);
  });

  it('is 0 without dates', () => {
    expect(countSessionsInDates(sessions, [])).toBe(0);
  });
});
