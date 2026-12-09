import { avatarInitial, yearMonths } from '../profileStats';
import type { WorkoutSession } from '../../types/training.types';

const s = (date: string, vol: number, deleted = false) =>
  ({ id: date + vol, date, totalVolumeKg: vol, deleted }) as unknown as WorkoutSession;

describe('profileStats', () => {
  it('buckets workouts per month for one year', () => {
    const y = yearMonths(
      [
        s('2026-01-03', 100),
        s('2026-01-20', 50),
        s('2026-03-01', 10),
        s('2025-12-30', 999),
        s('2026-02-01', 5, true),
      ],
      2026
    );
    expect(y.counts.slice(0, 4)).toEqual([2, 0, 1, 0]);
    expect(y.total).toBe(3);
    expect(y.monthsActive).toBe(2);
    expect(y.bestMonth).toBe(0);
    expect(y.volumeKg).toBe(160);
  });
  it('has no best month when empty', () => {
    expect(yearMonths([], 2026).bestMonth).toBe(-1);
  });
  it('takes the first letter of a name', () => {
    expect(avatarInitial(' naveen')).toBe('N');
    expect(avatarInitial('')).toBe('A');
    expect(avatarInitial()).toBe('A');
  });
});
