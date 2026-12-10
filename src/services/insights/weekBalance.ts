export type BalanceAxisId = 'calories' | 'protein' | 'water' | 'steps' | 'weighIns';

export interface BalanceAxis {
  id: BalanceAxisId;
  label: string;
  /** 0-1 */
  value: number;
}

export interface WeekBalanceInput {
  /** Days inside the calorie zone and logged days (unlogged days are not misses) */
  calorieHits: number;
  calorieLogged: number;
  proteinAvg: number;
  proteinTarget: number;
  waterAvg: number;
  waterGoal: number;
  /** Days on the step goal and logged step days: the same basis as the Steps details */
  stepHits: number;
  stepLogged: number;
  weighInDays: number;
  /** Anything logged at all this week */
  hasData: boolean;
}

export interface WeekBalance {
  hasData: boolean;
  axes: BalanceAxis[];
  strongest: BalanceAxis;
  weakest: BalanceAxis;
  /** Axes above zero; a radar needs at least 3 to read as a shape */
  filledAxes: number;
}

/** Below this many non-zero axes the radar collapses to a line, so show bars instead. */
export const MIN_RADAR_AXES = 3;

/** Weigh-ins in a week that fill the axis: a few a week is enough to see a trend. */
export const WEEKLY_WEIGH_INS_TARGET = 3;

const ratio = (num: number, den: number) =>
  den > 0 && Number.isFinite(num) ? Math.min(1, Math.max(0, num / den)) : 0;

/** Five goal-completion ratios (each clamped to 0-1) for the week balance radar. */
export function buildWeekBalance(i: WeekBalanceInput): WeekBalance {
  const axes: BalanceAxis[] = [
    { id: 'calories', label: 'Calories', value: ratio(i.calorieHits, i.calorieLogged) },
    { id: 'protein', label: 'Protein', value: ratio(i.proteinAvg, i.proteinTarget) },
    { id: 'water', label: 'Water', value: ratio(i.waterAvg, i.waterGoal) },
    { id: 'steps', label: 'Steps', value: ratio(i.stepHits, i.stepLogged) },
    { id: 'weighIns', label: 'Weigh-ins', value: ratio(i.weighInDays, WEEKLY_WEIGH_INS_TARGET) },
  ];
  let strongest = axes[0];
  let weakest = axes[0];
  axes.forEach(a => {
    if (a.value > strongest.value) strongest = a;
    if (a.value < weakest.value) weakest = a;
  });
  return {
    hasData: i.hasData,
    axes,
    strongest,
    weakest,
    filledAxes: axes.filter(a => a.value > 0).length,
  };
}
