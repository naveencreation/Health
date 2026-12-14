/** Training card wording and targets scaled to the viewed period. Pure: no React. */
import type { ReportTimeframe } from './periodRange';

export interface TrainingOverview {
  target: number;
  label: string;
  note: string;
  /** Week view only: how many slots to draw and how many are done */
  slots: { total: number; done: number } | null;
}

const WORD: Record<ReportTimeframe, string> = { weekly: 'week', monthly: 'month', yearly: 'year' };

/** Weekly target scaled by the length of the period in days (a week gives the target itself). */
export function scaledWorkoutTarget(weeklyGoal: number, periodDays: number): number {
  const goal = Math.max(1, weeklyGoal || 3);
  return Math.max(1, Math.round((goal * periodDays) / 7));
}

export function buildTrainingOverview(args: {
  count: number;
  weeklyGoal: number;
  timeframe: ReportTimeframe;
  periodDays: number;
  isCurrent: boolean;
}): TrainingOverview {
  const { count, weeklyGoal, timeframe, periodDays, isCurrent } = args;
  const word = WORD[timeframe];
  const target = scaledWorkoutTarget(weeklyGoal, periodDays);
  const when = isCurrent ? `this ${word}` : `that ${word}`;
  const label =
    timeframe === 'weekly'
      ? isCurrent
        ? 'Weekly workouts'
        : 'Workouts that week'
      : `Workouts ${when}`;
  const note =
    count === 0
      ? `No sessions yet ${when}.`
      : count === 1
        ? `One session completed ${when}.`
        : `${count} sessions completed ${when}.`;
  const total = Math.min(target, 7);
  return {
    target,
    label,
    note,
    slots: timeframe === 'weekly' ? { total, done: Math.min(count, total) } : null,
  };
}
