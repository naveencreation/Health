import type { SeriesSummary } from './seriesSummary';

export interface GoalTakeaway {
  /** Bold lead, e.g. '3 of 4 days hit your goal.' */
  lead: string;
  /** Plain follow-up sentence; empty when there is nothing to add */
  detail: string;
}

const days = (n: number): string => `${n} ${n === 1 ? 'day' : 'days'}`;
const defaultAmount = (n: number): string => new Intl.NumberFormat('en-US').format(Math.round(n));

/**
 * The one-line reading of a "reach your goal" week (water, steps).
 * `unitLabel` is the plain unit ('steps', 'L'); `formatAmount` formats the shortfall in that unit.
 */
export function goalTakeaway(
  summary: SeriesSummary,
  goal: number,
  unitLabel: string,
  formatAmount: (n: number) => string = defaultAmount
): GoalTakeaway {
  if (summary.partialToday) {
    return { lead: 'So far today.', detail: 'Today is still in progress.' };
  }
  if (!(goal > 0)) {
    return { lead: `${summary.logged} logged ${summary.logged === 1 ? 'day' : 'days'}`, detail: '' };
  }
  const lead = `${summary.hits} of ${days(summary.logged)} hit your goal.`;
  if (summary.hits === summary.logged) {
    return { lead, detail: 'Every logged day reached your goal.' };
  }
  if (summary.avg >= goal) {
    return { lead, detail: 'Your average is above your goal.' };
  }
  return {
    lead,
    detail: `About ${formatAmount(goal - summary.avg)} ${unitLabel} a day short of your goal.`,
  };
}
