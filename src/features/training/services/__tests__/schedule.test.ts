import {
  resolveScheduledProgramDay,
  resolveTomorrowProgramDay,
  shouldAdvanceRotation,
  trainingReminderWeekdays,
} from '../schedule';
import { ActiveProgramState, Routine, TrainingProgram } from '../../types/training.types';

const program: TrainingProgram = {
  id: 'p1',
  name: 'PPL',
  goal: 'x',
  daysPerWeek: 3,
  level: 'Beginner',
  equipmentLabel: 'Gym',
  weeks: 8,
  progressionMode: 'double',
  days: [
    { label: 'Push', routineId: 'r_push', exercises: ['a'] },
    { label: 'Pull', exercises: ['b'] },
    { label: 'Legs', exercises: ['c'] },
  ],
};

const base: ActiveProgramState = {
  programId: 'p1',
  scheduleKind: 'weekdays',
  weekdays: [1, 3, 5], // Mon Wed Fri
  rotationIndex: 0,
  weekNumber: 1,
  startedAt: '2026-12-01T00:00:00.000Z',
};

describe('schedule', () => {
  it('resolves by local date weekday (2026-12-07 is a Monday)', () => {
    expect(resolveScheduledProgramDay([program], base, '2026-12-07')?.label).toBe('Push');
    expect(resolveScheduledProgramDay([program], base, '2026-12-09')?.label).toBe('Pull');
    expect(resolveScheduledProgramDay([program], base, '2026-12-08')).toBeNull();
  });

  it('returns null for the skipped date and for no active program', () => {
    expect(
      resolveScheduledProgramDay([program], { ...base, skippedDate: '2026-12-07' }, '2026-12-07')
    ).toBeNull();
    expect(resolveScheduledProgramDay([program], null, '2026-12-07')).toBeNull();
  });

  it('prefers a custom routine mapped to the weekday', () => {
    const routine: Routine = {
      id: 'r_custom',
      name: 'Custom',
      archived: false,
      exercises: [{ exerciseId: 'z', sets: 3, repMin: 8, repMax: 12 }],
      updatedAt: '2026-12-01T00:00:00.000Z',
    };
    const day = resolveScheduledProgramDay(
      [program],
      { ...base, routineWeekdays: { '1': 'r_custom' } },
      '2026-12-07',
      [routine]
    );
    expect(day).toEqual({ label: 'Custom', routineId: 'r_custom', exercises: ['z'] });
  });

  it('rotation uses rotationIndex; tomorrow is the next index', () => {
    const rot: ActiveProgramState = { ...base, scheduleKind: 'rotation', rotationIndex: 4 };
    expect(resolveScheduledProgramDay([program], rot, '2026-12-08')?.label).toBe('Pull');
    expect(resolveTomorrowProgramDay([program], rot, '2026-12-08')?.label).toBe('Legs');
  });

  it('weekday tomorrow looks ahead to the next scheduled day', () => {
    expect(resolveTomorrowProgramDay([program], base, '2026-12-07')?.label).toBe('Pull');
  });

  describe('shouldAdvanceRotation', () => {
    const rot: ActiveProgramState = { ...base, scheduleKind: 'rotation', rotationIndex: 0 };
    it('advances only when the finished routine is the scheduled day', () => {
      expect(shouldAdvanceRotation([program], rot, { routineId: 'r_push', name: 'Push' })).toBe(
        true
      );
      expect(shouldAdvanceRotation([program], rot, { routineId: 'other', name: 'Push' })).toBe(
        false
      );
      expect(shouldAdvanceRotation([program], rot, { routineId: null, name: 'Freestyle' })).toBe(
        false
      );
    });
    it('matches routine-less template days by label, not for backdated', () => {
      const r1 = { ...rot, rotationIndex: 1 };
      expect(shouldAdvanceRotation([program], r1, { routineId: null, name: 'Pull' })).toBe(true);
      expect(
        shouldAdvanceRotation([program], r1, { routineId: null, name: 'Pull', backdated: true })
      ).toBe(false);
    });
    it('never advances for weekday schedules', () => {
      expect(shouldAdvanceRotation([program], base, { routineId: 'r_push', name: 'Push' })).toBe(
        false
      );
    });
  });

  it('reminder weekdays: rotation programs stay daily even with routine overrides', () => {
    const rotation: ActiveProgramState = {
      ...base,
      scheduleKind: 'rotation',
      routineWeekdays: { '2': 'r_x' },
    };
    expect(trainingReminderWeekdays(rotation)).toBeUndefined();
    expect(trainingReminderWeekdays(null)).toBeUndefined();
  });

  it('reminder weekdays: weekday programs merge overrides', () => {
    const withOverride: ActiveProgramState = { ...base, routineWeekdays: { '2': 'r_x', '4': '' } };
    expect(trainingReminderWeekdays(withOverride)?.sort()).toEqual([1, 2, 3, 5]);
  });
});
