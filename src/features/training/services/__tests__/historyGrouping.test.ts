import { WorkoutSession } from '../../types/training.types';
import { formatWeekRange, groupSessionsByWeek } from '../historyGrouping';

const NOW = new Date(2026, 11, 9, 12); // Wed 9 Dec 2026

const mk = (id: string, d: Date, volumeKg = 1000, extra: Partial<WorkoutSession> = {}) =>
  ({
    id,
    date: '',
    name: id,
    startedAt: d.toISOString(),
    totalVolumeKg: volumeKg,
    ...extra,
  }) as WorkoutSession;

describe('groupSessionsByWeek', () => {
  it('titles the current and previous week, then date ranges, newest first', () => {
    const sections = groupSessionsByWeek(
      [
        mk('a', new Date(2026, 11, 8, 9)), // Tue this week
        mk('b', new Date(2026, 11, 2, 9)), // Wed last week
        mk('c', new Date(2026, 10, 25, 9)), // Wed 25 Nov -> week 23-29 Nov
      ],
      NOW
    );
    expect(sections.map(s => s.title)).toEqual(['This week', 'Last week', '23–29 Nov']);
  });

  it('sums workouts and volume per week and sorts sessions newest first', () => {
    const [week] = groupSessionsByWeek(
      [
        mk('early', new Date(2026, 11, 7, 7), 2000),
        mk('late', new Date(2026, 11, 9, 7), 3500),
        mk('gone', new Date(2026, 11, 8, 7), 9999, { deleted: true }),
      ],
      NOW
    );
    expect(week.workouts).toBe(2);
    expect(week.volumeKg).toBe(5500);
    expect(week.data.map(s => s.id)).toEqual(['late', 'early']);
  });

  it('puts Sunday in the week that started the previous Monday', () => {
    const sections = groupSessionsByWeek([mk('sun', new Date(2026, 11, 6, 20))], NOW);
    expect(sections).toHaveLength(1);
    expect(sections[0].title).toBe('Last week');
  });

  it('returns nothing for empty history', () => {
    expect(groupSessionsByWeek([], NOW)).toEqual([]);
  });
});

describe('formatWeekRange', () => {
  it('spans months and years when needed', () => {
    expect(formatWeekRange(new Date(2026, 10, 30), NOW)).toBe('30 Nov – 6 Dec');
    expect(formatWeekRange(new Date(2025, 11, 29), NOW)).toBe('29 Dec – 4 Jan');
    expect(formatWeekRange(new Date(2025, 5, 2), NOW)).toBe('2–8 Jun 2025');
  });
});
