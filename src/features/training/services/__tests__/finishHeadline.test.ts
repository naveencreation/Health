import { WorkoutSession } from '../../types/training.types';
import { pickFinishHeadline, trainingDayStreak } from '../finishHeadline';

const day = (date: string, deleted = false) => ({ date, deleted }) as unknown as WorkoutSession;

describe('pickFinishHeadline', () => {
  it('prefers a record over the goal and the streak', () => {
    const h = pickFinishHeadline({ prCount: 2, weeklyGoalReached: true, streakDays: 5 });
    expect(h).toMatchObject({ key: 'pr', pill: '2 new records', headline: 'New personal record' });
    expect(h.body).toContain('2 exercises');
    expect(pickFinishHeadline({ prCount: 1, weeklyGoalReached: false, streakDays: 0 }).pill).toBe(
      '1 new record'
    );
  });

  it('then the weekly goal, then a streak of 3+, then the default', () => {
    expect(pickFinishHeadline({ prCount: 0, weeklyGoalReached: true, streakDays: 9 }).key).toBe(
      'goal'
    );
    const s = pickFinishHeadline({ prCount: 0, weeklyGoalReached: false, streakDays: 3 });
    expect(s.key).toBe('streak');
    expect(s.body).toBe('3 days in a row. The hard part is not stopping.');
    expect(
      pickFinishHeadline({ prCount: 0, weeklyGoalReached: false, streakDays: 2 })
    ).toMatchObject({
      key: 'bank',
      headline: 'Another one in the bank',
    });
  });
});

describe('trainingDayStreak', () => {
  it('counts consecutive days back from the end date and ignores deleted sessions', () => {
    const list = [day('2026-12-06'), day('2026-12-05'), day('2026-12-04', true), day('2026-12-03')];
    expect(trainingDayStreak(list, '2026-12-06')).toBe(2);
    expect(
      trainingDayStreak([day('2026-12-06'), day('2026-12-05'), day('2026-12-04')], '2026-12-06')
    ).toBe(3);
    expect(trainingDayStreak([], '2026-12-06')).toBe(0);
  });

  it('crosses a month boundary', () => {
    expect(
      trainingDayStreak([day('2026-12-01'), day('2026-11-30'), day('2026-11-29')], '2026-12-01')
    ).toBe(3);
  });
});
