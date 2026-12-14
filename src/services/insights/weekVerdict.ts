import { SeriesSummary } from './seriesSummary';

export interface WeekVerdictInput {
  /** Calorie summary in 'band' mode (null when no meals are logged this week) */
  calorie: SeriesSummary | null;
  currentWeek?: boolean;
}

export interface WeekVerdict {
  eyebrow: string;
  headline: string;
  body: string;
  /**
   * 'cheer' shows the celebrating mascot; 'none' hides it, because a cheering mascot over a poor
   * or thin week would be tone-deaf.
   */
  mood: 'cheer' | 'none';
}

/** Index of the single best step day, or null unless at least two days are logged and one wins. */
export function bestStepDayIndex(stepValues: number[]): number | null {
  const logged = stepValues.filter(v => v > 0);
  if (logged.length < 2) return null;
  const max = Math.max(...logged);
  if (logged.filter(v => v === max).length > 1) return null;
  return stepValues.indexOf(max);
}

const pluralDays = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`;

/**
 * The short, warm sentence at the top of Insights, always about calories. Counts logged days
 * only: an unlogged day is "not logged", not "missed". No medical claims.
 */
export function buildWeekVerdict({ calorie, currentWeek = true }: WeekVerdictInput): WeekVerdict {
  const eyebrow = currentWeek ? 'THIS WEEK' : 'SELECTED WEEK';
  if (!calorie) {
    return {
      eyebrow,
      headline: currentWeek ? 'Your week starts here' : 'No meals logged',
      body: currentWeek ? "Log a meal and I'll track your zone." : 'Choose another week to see your calorie trends.',
      mood: 'none',
    };
  }
  const { hits, logged, completeBuckets, partialToday } = calorie;
  // Fewer than half of the finished days logged: not enough to score
  if (partialToday || logged * 2 < completeBuckets) {
    return {
      eyebrow,
      headline: partialToday ? 'Today in progress' : `${logged} completed ${logged === 1 ? 'day' : 'days'} logged`,
      body: currentWeek ? 'Log a few more days and I will show how often you land in your zone.' : 'Log at least half the days in a week to see how often you landed in your zone.',
      mood: 'none',
    };
  }
  const headline = `In your zone\n${hits} of ${pluralDays(logged)}`;
  if (hits === logged) {
    return { eyebrow, headline, body: 'Every completed logged day on target!', mood: 'cheer' };
  }
  if (hits * 2 >= logged) {
    return { eyebrow, headline, body: 'Nice rhythm! Keep it going.', mood: 'cheer' };
  }
  return {
    eyebrow,
    headline,
    body: 'Based on logged meals. Missing meals can change this picture.',
    mood: 'none',
  };
}
