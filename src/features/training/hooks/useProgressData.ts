import { useMemo, useState } from 'react';
import { useDailyLog, useGoals } from '@/context';
import { resolveGoals } from '@/services/domain/goals';
import { weightHistoryRows } from '@/features/weight/services/weightHistory';
import { toDateString } from '@/utils/dateUtils';
import type { WeightUnit } from '@/utils/units';
import { getExerciseCatalog } from '../data/exerciseCatalog';
import { dailyWeighIns } from '../services/bodyweightStats';
import { activeSessions, type MuscleLookup } from '../services/progressMath';
import { useProgressStore } from './useProgressStore';
import { useTraining } from './useTraining';

/** Everything the Progress screens derive from: sessions, weigh-ins, units and local extras. */
export function useProgressData() {
  const { sessions, customExercises, routines, settings, updateSettings } = useTraining();
  const { userGoals, updateGoals } = useGoals();
  const { dailyLogs, logWeight, deleteWeightEntry } = useDailyLog();
  const store = useProgressStore();
  const [todayKey] = useState(() => toDateString());
  const unit: WeightUnit = userGoals.weightUnit === 'lbs' ? 'lbs' : 'kg';

  const active = useMemo(() => activeSessions(sessions), [sessions]);
  const lookup = useMemo<MuscleLookup>(() => {
    const out: MuscleLookup = {};
    for (const c of [...getExerciseCatalog(), ...customExercises.filter(x => !x.deleted)]) {
      out[c.id] = { primaryMuscle: c.primaryMuscle, secondaryMuscles: c.secondaryMuscles };
    }
    return out;
  }, [customExercises]);

  const goals = resolveGoals(userGoals);
  const rows = useMemo(
    () => weightHistoryRows(dailyLogs, userGoals.startWeightKg),
    [dailyLogs, userGoals.startWeightKg]
  );
  const weighIns = useMemo(() => dailyWeighIns(rows), [rows]);

  return {
    sessions: active,
    routines,
    settings,
    lookup,
    todayKey,
    unit,
    unitLabel: unit === 'lbs' ? 'lb' : 'kg',
    // No stored length-unit preference: pounds users read circumferences in inches
    heightUnit: unit === 'lbs' ? ('ft' as const) : ('cm' as const),
    weighIns,
    weightRows: rows,
    goalWeightKg: goals.targetWeightKg as number | null,
    updateGoals,
    updateSettings,
    logWeight,
    deleteWeightEntry,
    store,
  };
}
