import { parseDateString, toDateString } from '@/utils/dateUtils';
import { WorkoutSession } from '../types/training.types';

export type FinishHeadlineKey = 'pr' | 'goal' | 'streak' | 'bank';

export interface FinishHeadline {
  key: FinishHeadlineKey;
  /** "2 new records" pill next to the eyebrow, only for a PR headline. */
  pill: string | null;
  headline: string;
  body: string;
}

/** Days in a row (ending on `endDate`) that have at least one saved session. */
export function trainingDayStreak(sessions: WorkoutSession[], endDate: string): number {
  const days = new Set(sessions.filter(s => !s.deleted).map(s => s.date));
  let streak = 0;
  const cursor = parseDateString(endDate);
  while (days.has(toDateString(cursor))) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

/**
 * The finish headline, first match wins: a new personal record, the weekly goal reached, a streak
 * of three or more days, otherwise the default.
 */
export function pickFinishHeadline(input: {
  prCount: number;
  weeklyGoalReached: boolean;
  streakDays: number;
}): FinishHeadline {
  const { prCount, weeklyGoalReached, streakDays } = input;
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
  if (streakDays >= 3) {
    return {
      key: 'streak',
      pill: null,
      headline: 'Streak alive',
      body: `${streakDays} days in a row. The hard part is not stopping.`,
    };
  }
  return {
    key: 'bank',
    pill: null,
    headline: 'Another one in the bank',
    body: 'Logged and counted. Consistency is what moves the numbers.',
  };
}
