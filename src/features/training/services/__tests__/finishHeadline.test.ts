import { pickFinishHeadline } from '../finishHeadline';

describe('pickFinishHeadline', () => {
  it('prefers a record over the goal and the streak', () => {
    const h = pickFinishHeadline({ prCount: 2, weeklyGoalReached: true, streakWeeks: 5 });
    expect(h).toMatchObject({ key: 'pr', pill: '2 new records', headline: 'New personal record' });
    expect(h.body).toContain('2 exercises');
    expect(pickFinishHeadline({ prCount: 1, weeklyGoalReached: false, streakWeeks: 0 }).pill).toBe(
      '1 new record'
    );
  });

  it('then the weekly goal, then a streak of 2+ weeks, then the default', () => {
    expect(pickFinishHeadline({ prCount: 0, weeklyGoalReached: true, streakWeeks: 9 }).key).toBe(
      'goal'
    );
    const s = pickFinishHeadline({ prCount: 0, weeklyGoalReached: false, streakWeeks: 2 });
    expect(s.key).toBe('streak');
    expect(s.body).toBe(
      '2 weeks in a row hitting your weekly goal. The hard part is not stopping.'
    );
    expect(
      pickFinishHeadline({ prCount: 0, weeklyGoalReached: false, streakWeeks: 1 })
    ).toMatchObject({
      key: 'bank',
      headline: 'Another one in the bank',
    });
  });

  it('gives the first-ever workout its own headline', () => {
    const h = pickFinishHeadline({
      prCount: 3,
      weeklyGoalReached: true,
      streakWeeks: 0,
      isFirstWorkout: true,
    });
    expect(h).toMatchObject({ key: 'first', headline: 'First workout done', pill: null });
  });
});
