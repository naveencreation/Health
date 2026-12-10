import { useCallback, useMemo } from 'react';
import { useDailyLog, useGoals } from '@/context';
import { WaterLogEntry } from '@/types';
import { BIOMETRIC_DEFAULTS } from '@/constants/biometricDefaults';
import { effectiveWaterMl } from '../services/beverages';

export interface UseHydrationReturn {
  date: string;
  /** Water that counts toward the goal (alcohol excluded) */
  currentWaterMl: number;
  /** Everything logged that day, counted or not */
  loggedTotalMl: number;
  targetWaterMl: number;
  percentage: number;
  waterEntries: WaterLogEntry[];
  addWater: (amountMl: number, beverageType?: string) => void;
  removeWaterEntry: (entryId: string, date?: string) => void;
  updateWaterEntry: (
    entryId: string,
    updates: Partial<WaterLogEntry> | number,
    date?: string
  ) => void;
  resetWater: () => void;
}

/**
 * Domain-specific hook encapsulating all hydration tracking,
 * calculations, container volumes, and goal progress.
 */
export function useHydration(): UseHydrationReturn {
  const {
    currentLog,
    dailyLogs,
    selectedDate,
    addWater: contextAddWater,
    removeWaterEntry: contextRemoveWaterEntry,
    updateWaterEntry: contextUpdateWaterEntry,
    resetWater: contextResetWater,
  } = useDailyLog();

  const { userGoals } = useGoals();

  const logForDate = dailyLogs?.[selectedDate] || currentLog;
  const loggedTotalMl = logForDate?.waterMl || 0;
  const currentWaterMl = effectiveWaterMl(logForDate);
  const targetWaterMl = userGoals?.waterGoalMl || BIOMETRIC_DEFAULTS.waterGoalMl;

  const percentage = useMemo(() => {
    if (targetWaterMl <= 0) return 0;
    return Math.min(100, Math.round((currentWaterMl / targetWaterMl) * 100));
  }, [currentWaterMl, targetWaterMl]);

  const waterEntries = useMemo(() => {
    return logForDate?.waterEntries || [];
  }, [logForDate?.waterEntries]);

  const addWater = useCallback(
    (amountMl: number, beverageType?: string) => {
      contextAddWater(amountMl, beverageType);
    },
    [contextAddWater]
  );

  const removeWaterEntry = useCallback(
    (entryId: string, date?: string) => {
      contextRemoveWaterEntry(entryId, date ?? selectedDate);
    },
    [contextRemoveWaterEntry, selectedDate]
  );

  const updateWaterEntry = useCallback(
    (entryId: string, updates: Partial<WaterLogEntry> | number, date?: string) => {
      const payload: Partial<WaterLogEntry> =
        typeof updates === 'number' ? { amountMl: updates } : updates;
      contextUpdateWaterEntry(entryId, payload, date ?? selectedDate);
    },
    [contextUpdateWaterEntry, selectedDate]
  );

  const resetWater = useCallback(() => {
    contextResetWater();
  }, [contextResetWater]);

  return {
    date: selectedDate,
    currentWaterMl,
    loggedTotalMl,
    targetWaterMl,
    percentage,
    waterEntries,
    addWater,
    removeWaterEntry,
    updateWaterEntry,
    resetWater,
  };
}
