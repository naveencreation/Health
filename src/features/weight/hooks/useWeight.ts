import { useMemo } from 'react';
import { resolveGoals } from '@/services/domain/goals';
import { useDailyLog, useGoals } from '@/context';
import { kgToDisplay } from '@/utils/units';
import { computeBmi, getBmiCategory, type BmiCategory } from '@/services/domain/bmi';

export interface UseWeightReturn {
  date: string;
  unit: 'kg' | 'lbs';
  currentWeightKg: number;
  hasRecordedWeight: boolean;
  startWeightKg: number;
  targetWeightKg: number;
  displayCurrentWeight: string;
  displayStartWeight: string;
  displayTargetWeight: string;
  displayDelta: string;
  progressPercent: number;
  deltaKg: number;
  isLoss: boolean;
  isGain: boolean;
  /** null when no height is on file */
  bmi: number | null;
  bmiCategory: BmiCategory | null;
}

/**
 * Domain-specific hook encapsulating weight metrics, BMI calculation,
 * progress toward target weight, delta vs previous weigh-in, and logging actions.
 */
export function useWeight(): UseWeightReturn {
  const { currentLog, dailyLogs, selectedDate } = useDailyLog();

  const { userGoals } = useGoals();

  const unit: 'kg' | 'lbs' = userGoals.weightUnit === 'lbs' ? 'lbs' : 'kg';

  const logForDate = dailyLogs?.[selectedDate] || currentLog;
  const goals = resolveGoals(userGoals);
  const currentWeightRaw = logForDate?.weightKg ?? goals.currentWeightKg;
  const currentWeightKg = Math.round(currentWeightRaw * 100) / 100;

  const startWeightRaw = goals.startWeightKg;
  const targetWeightRaw = goals.targetWeightKg;

  const startWeightKg = Math.round(startWeightRaw * 10) / 10;
  const targetWeightKg = Math.round(targetWeightRaw * 10) / 10;

  const displayCurrentWeight = kgToDisplay(currentWeightKg, unit).toFixed(1);
  const displayStartWeight = kgToDisplay(startWeightKg, unit).toFixed(1);
  const displayTargetWeight = kgToDisplay(targetWeightKg, unit).toFixed(1);

  const weightEntries = useMemo(() => {
    return Array.isArray(logForDate?.weightEntries) ? logForDate.weightEntries : [];
  }, [logForDate?.weightEntries]);

  const deltaKg = useMemo(() => {
    if (weightEntries.length > 1) {
      const diff = weightEntries[0].weightKg - weightEntries[1].weightKg;
      return Math.round(diff * 10) / 10;
    }

    const sortedDates = Object.keys(dailyLogs || {})
      .filter(
        d =>
          d < selectedDate &&
          typeof dailyLogs[d]?.weightKg === 'number' &&
          dailyLogs[d]!.weightKg! > 0
      )
      .sort((a, b) => b.localeCompare(a));

    if (sortedDates.length > 0) {
      const prevDayWeight = dailyLogs[sortedDates[0]].weightKg!;
      const diff = currentWeightKg - prevDayWeight;
      return Math.round(diff * 10) / 10;
    }

    const diffFromStart = currentWeightKg - startWeightKg;
    return Math.round(diffFromStart * 10) / 10;
  }, [weightEntries, dailyLogs, selectedDate, currentWeightKg, startWeightKg]);

  const displayDelta = kgToDisplay(Math.abs(deltaKg), unit).toFixed(1);
  const isLoss = deltaKg < 0;
  const isGain = deltaKg > 0;

  const progressPercent = useMemo(() => {
    const totalSpan = Math.abs(startWeightKg - targetWeightKg);
    if (totalSpan === 0) return 100;

    let completed = 0;
    if (startWeightKg >= targetWeightKg) {
      completed = startWeightKg - currentWeightKg;
    } else {
      completed = currentWeightKg - startWeightKg;
    }

    const pct = Math.round((completed / totalSpan) * 100);
    return Math.max(0, Math.min(100, pct));
  }, [startWeightKg, targetWeightKg, currentWeightKg]);

  const heightCm = userGoals.heightCm;
  const bmi = useMemo(() => computeBmi(currentWeightKg, heightCm), [currentWeightKg, heightCm]);

  const bmiCategory = useMemo(() => (bmi === null ? null : getBmiCategory(bmi)), [bmi]);

  return {
    date: selectedDate,
    unit,
    currentWeightKg,
    hasRecordedWeight: typeof logForDate?.weightKg === 'number',
    startWeightKg,
    targetWeightKg,
    displayCurrentWeight,
    displayStartWeight,
    displayTargetWeight,
    displayDelta,
    progressPercent,
    deltaKg,
    isLoss,
    isGain,
    bmi,
    bmiCategory,
  };
}
