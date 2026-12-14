import { useMemo } from 'react';
import { resolveGoals } from '@/services/domain/goals';
import { useDailyLog, useGoals } from '@/context';
import { kgToDisplay } from '@/utils/units';
import { fmtShortDate, formatTime12h } from '@/utils/format';
import { computeBmi, getBmiCategory, type BmiCategory } from '@/services/domain/bmi';
import {
  startWeightKg as resolveStartWeightKg,
  weighInsNewestFirst,
} from '@/services/domain/weight';
import { changeIsTowardGoal, weightGoalStatus } from '../services/weightGoalStatus';
import { weightTrendPoints, type WeightTrendPoint } from '../services/weightTrend';

export interface UseWeightReturn {
  date: string;
  unit: 'kg' | 'lbs';
  /** Latest weigh-in; the profile weight only when nothing was ever logged */
  currentWeightKg: number;
  hasRecordedWeight: boolean;
  /** "1 Oct", the date of the latest weigh-in; null when none */
  lastWeighInLabel: string | null;
  /** Time of the newest weigh-in, e.g. '11:39 PM'; null when unknown */
  lastWeighInTime: string | null;
  /** Number of logged weigh-ins */
  weighInCount: number;
  startWeightKg: number;
  targetWeightKg: number;
  displayCurrentWeight: string;
  displayStartWeight: string;
  displayTargetWeight: string;
  displayDelta: string;
  progressPercent: number;
  /** Change against the weigh-in before the latest; 0 with fewer than two */
  deltaKg: number;
  /** True when there are two or more weigh-ins to compare */
  hasDelta: boolean;
  /** True when the latest change (deltaKg) moves toward the target weight */
  deltaTowardGoal: boolean;
  /** "since 30 Sep": the date of the weigh-in the change is measured from */
  deltaSinceLabel: string | null;
  isLoss: boolean;
  isGain: boolean;
  /** Current weight is at or beyond the target in the goal's direction */
  goalReached: boolean;
  /** Distance left to the target in kg (0 when reached) */
  toGoKg: number;
  /** Distance beyond the target in the goal direction in kg (0 when not reached) */
  pastGoalKg: number;
  /** One weigh-in per day for the last 90 days, oldest first, at most 30 */
  trendPoints: WeightTrendPoint[];
  /** current - start in kg, rounded to 0.1 */
  totalChangeKg: number;
  /** True when totalChangeKg moves toward the target */
  changeTowardGoal: boolean;
  /** null when no height is on file */
  bmi: number | null;
  bmiCategory: BmiCategory | null;
  heightCm: number | null;
}

/**
 * Domain-specific hook encapsulating weight metrics, BMI calculation,
 * progress toward target weight and the change since the previous weigh-in.
 * "Current" always means the latest weigh-in, whatever day is selected.
 */
export function useWeight(): UseWeightReturn {
  const { dailyLogs, selectedDate, todayStr } = useDailyLog();
  const { userGoals } = useGoals();

  const unit: 'kg' | 'lbs' = userGoals.weightUnit === 'lbs' ? 'lbs' : 'kg';
  const goals = resolveGoals(userGoals);

  const weighIns = useMemo(() => weighInsNewestFirst(dailyLogs), [dailyLogs]);
  const latest = weighIns[0] ?? null;
  const previous = weighIns[1] ?? null;

  const currentWeightKg = Math.round((latest?.kg ?? goals.currentWeightKg) * 100) / 100;
  const startWeightKg = Math.round(resolveStartWeightKg(dailyLogs, userGoals) * 10) / 10;
  const targetWeightKg = Math.round(goals.targetWeightKg * 10) / 10;

  const displayCurrentWeight = kgToDisplay(currentWeightKg, unit).toFixed(1);
  const displayStartWeight = kgToDisplay(startWeightKg, unit).toFixed(1);
  const displayTargetWeight = kgToDisplay(targetWeightKg, unit).toFixed(1);

  const hasDelta = latest !== null && previous !== null;
  const deltaKg = hasDelta ? Math.round((latest.kg - previous.kg) * 10) / 10 : 0;
  const displayDelta = kgToDisplay(Math.abs(deltaKg), unit).toFixed(1);
  const isLoss = deltaKg < 0;
  const isGain = deltaKg > 0;

  const progressPercent = useMemo(() => {
    const totalSpan = Math.abs(startWeightKg - targetWeightKg);
    if (totalSpan === 0) return 100;

    const completed =
      startWeightKg >= targetWeightKg
        ? startWeightKg - currentWeightKg
        : currentWeightKg - startWeightKg;

    const pct = Math.round((completed / totalSpan) * 100);
    return Math.max(0, Math.min(100, pct));
  }, [startWeightKg, targetWeightKg, currentWeightKg]);

  const deltaTowardGoal = changeIsTowardGoal(startWeightKg, targetWeightKg, deltaKg);

  const trendPoints = useMemo(() => weightTrendPoints(dailyLogs, todayStr), [dailyLogs, todayStr]);

  const goalStatus = useMemo(
    () => weightGoalStatus(startWeightKg, currentWeightKg, targetWeightKg),
    [startWeightKg, currentWeightKg, targetWeightKg]
  );

  const heightCm = userGoals.heightCm || null;
  const bmi = useMemo(() => computeBmi(currentWeightKg, heightCm), [currentWeightKg, heightCm]);
  const bmiCategory = useMemo(() => (bmi === null ? null : getBmiCategory(bmi)), [bmi]);

  return {
    date: selectedDate,
    unit,
    currentWeightKg,
    hasRecordedWeight: latest !== null,
    lastWeighInLabel: latest ? fmtShortDate(latest.date) : null,
    lastWeighInTime: formatTime12h(latest?.loggedAt) || null,
    weighInCount: weighIns.length,
    startWeightKg,
    targetWeightKg,
    displayCurrentWeight,
    displayStartWeight,
    displayTargetWeight,
    displayDelta,
    progressPercent,
    deltaKg,
    hasDelta,
    deltaTowardGoal,
    deltaSinceLabel: hasDelta ? `since ${fmtShortDate(previous.date)}` : null,
    isLoss,
    isGain,
    ...goalStatus,
    trendPoints,
    bmi,
    bmiCategory,
    heightCm,
  };
}
