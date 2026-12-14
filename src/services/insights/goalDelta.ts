/** Wording for how a daily average sits against its goal. Pure: no React. */

export type GoalDirection = 'above' | 'below' | 'on';

export interface GoalDelta {
  direction: GoalDirection;
  /** Whole percent away from the goal (0 for 'on') */
  percent: number;
  text: string;
}

/**
 * "13% above your goal", "8% below your goal" or "Right on your goal"; null without a goal.
 * `goalWord` replaces "your goal" ("daily goal" in the year view).
 */
export function goalDelta(avg: number, goal: number, goalWord = 'your goal'): GoalDelta | null {
  if (!(goal > 0) || !Number.isFinite(avg)) return null;
  const percent = Math.round((Math.abs(avg - goal) / goal) * 100);
  if (percent === 0) return { direction: 'on', percent: 0, text: `Right on ${goalWord}` };
  const direction: GoalDirection = avg > goal ? 'above' : 'below';
  return { direction, percent, text: `${percent}% ${direction} ${goalWord}` };
}
