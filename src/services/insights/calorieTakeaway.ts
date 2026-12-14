import { CALORIE_ZONE_FRACTION, type SeriesSummary } from './seriesSummary';

/** A calorie average further than this fraction under the goal usually means missing meals. */
const MISSING_MEALS_FRACTION = 0.3;

export interface CalorieTakeaway {
  /** Bold lead, e.g. '3 of 4 days in your zone.' */
  lead: string;
  /** Plain follow-up sentence; empty when there is nothing to add */
  detail: string;
}

const days = (n: number): string => `${n} ${n === 1 ? 'day' : 'days'}`;
const roundTo10 = (n: number): number => Math.round(n / 10) * 10;

/** The one-line reading of a calorie week against the goal zone (goal ± CALORIE_ZONE_FRACTION). */
export function calorieTakeaway(summary: SeriesSummary, goal: number): CalorieTakeaway {
  if (summary.partialToday) {
    return { lead: 'So far today.', detail: 'Today is still in progress.' };
  }
  if (!(goal > 0)) {
    return { lead: `${summary.logged} logged ${summary.logged === 1 ? 'day' : 'days'}`, detail: '' };
  }
  const lead = `${summary.hits} of ${days(summary.logged)} in your zone.`;
  const diff = summary.avg - goal;
  if (Math.abs(diff) <= goal * CALORIE_ZONE_FRACTION) {
    return { lead, detail: 'Your average is in your zone.' };
  }
  const amount = new Intl.NumberFormat('en-US').format(roundTo10(Math.abs(diff)));
  if (diff < -goal * MISSING_MEALS_FRACTION) {
    return {
      lead,
      detail: `You're logging about ${amount} kcal under your goal, so meals may be missing.`,
    };
  }
  return {
    lead,
    detail: `About ${amount} kcal a day ${diff < 0 ? 'under' : 'over'} your goal.`,
  };
}
