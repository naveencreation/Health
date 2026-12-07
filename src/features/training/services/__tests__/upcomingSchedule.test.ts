import { buildUpcomingDays } from '../upcomingSchedule';
import type { ActiveProgramState, TrainingProgram } from '../../types/training.types';

const program = {
  id: 'p1',
  days: [
    { label: 'Push', exercises: ['a', 'b'] },
    { label: 'Pull', exercises: ['c'] },
    { label: 'Legs', exercises: ['d', 'e', 'f'] },
  ],
} as unknown as TrainingProgram;

const base = {
  programId: 'p1',
  weekdays: [1, 3, 5],
  rotationIndex: 0,
  weekNumber: 1,
  startedAt: '2026-12-01T00:00:00.000Z',
};

describe('buildUpcomingDays', () => {
  it('returns nothing without an active program', () => {
    expect(buildUpcomingDays([program], null, [], '2026-12-07')).toEqual([]);
  });

  it('lists the next weekday-scheduled days with dates', () => {
    const active = { ...base, scheduleKind: 'weekdays' } as ActiveProgramState;
    // 2026-12-07 is a Monday, so the next days are Wed 9, Fri 11, Mon 14
    const days = buildUpcomingDays([program], active, [], '2026-12-07', 3);
    expect(days.map(d => d.dateStr)).toEqual(['2026-12-09', '2026-12-11', '2026-12-14']);
    expect(days[0].label).toBe('Pull');
    expect(days[1].exerciseCount).toBe(3);
  });

  it('lists following rotation days without dates', () => {
    const active = { ...base, scheduleKind: 'rotation', rotationIndex: 1 } as ActiveProgramState;
    const days = buildUpcomingDays([program], active, [], '2026-12-07', 3);
    expect(days.map(d => d.label)).toEqual(['Legs', 'Push']);
    expect(days.every(d => d.dateStr === null)).toBe(true);
  });
});
