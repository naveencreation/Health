export type FinishHeadlineKey = 'pr' | 'goal' | 'streak' | 'bank';

export interface FinishHeadline {
  key: FinishHeadlineKey;
  /** "2 new records" pill next to the eyebrow, only for a PR headline. */
  pill: string | null;
  headline: string;
  body: string;
}

/**
 * The finish headline, first match wins: a new personal record, the weekly goal reached, a streak
 * of two or more weeks that met the weekly goal, otherwise the default.
 */
export function pickFinishHeadline(input: {
  prCount: number;
  weeklyGoalReached: boolean;
  streakWeeks: number;
}): FinishHeadline {
  const { prCount, weeklyGoalReached, streakWeeks } = input;
  if (prCount > 0) {
    return {
      key: 'pr',
      pill: `${prCount} new ${prCount === 1 ? 'record' : 'records'}`,
      headline: 'New personal record',
      body:
        prCount > 1
          ? `You lifted more than ever on ${prCount} exercises. They are in your records now.`
          : 'You lifted more than ever on an exercise. It is in your records now.',
    };
  }
  if (weeklyGoalReached) {
    return {
      key: 'goal',
      pill: null,
      headline: 'Weekly goal reached',
      body: 'You hit the sessions you set out to do this week.',
    };
  }
  if (streakWeeks >= 2) {
    return {
      key: 'streak',
      pill: null,
      headline: 'Streak alive',
      body: `${streakWeeks} weeks in a row hitting your weekly goal. The hard part is not stopping.`,
    };
  }
  return {
    key: 'bank',
    pill: null,
    headline: 'Another one in the bank',
    body: 'Logged and counted. Consistency is what moves the numbers.',
  };
}
