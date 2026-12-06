import { useMemo } from 'react';
import { useDailyLog, useGoals } from '@/context';
import type { WorkoutUpdates } from '@/context/logs';
import { WorkoutActivity } from '@/types';
import { resolveGoals } from '@/services/domain/goals';
import {
  stepActiveMinutes,
  stepBurnKcal as burnForSteps,
  stepDistanceKm,
  workoutBurnKcal as sumWorkoutBurn,
} from '@/services/domain/stepMetrics';

export interface UseMovementReturn {
  steps: number;
  stepGoal: number;
  manualSteps: number;
  barPercent: number;
  actualStepPercent: number;
  isGoalReached: boolean;
  distanceKm: string;
  stepBurnKcal: number;
  activeMinutes: number;
  workoutBurnKcal: number;
  activities: WorkoutActivity[];
  addSteps: (stepsCount: number) => void;
  addWorkout: (name: string, durationMinutes: number, caloriesBurned: number) => void;
  updateWorkout: (id: string, updates: WorkoutUpdates) => void;
  removeWorkout: (id: string) => void;
}

/**
 * The selected day's steps and workouts with their derived numbers. The step total is the
 * logged one: Health Connect syncs write into the log (see features/health/stepSync), so
 * there is no second, live value to merge in.
 */
export function useMovement(): UseMovementReturn {
  const {
    currentLog,
    dailyLogs,
    selectedDate,
    addSteps,
    addWorkout,
    updateWorkout,
    removeWorkout,
  } = useDailyLog();

  const { userGoals } = useGoals();

  const logForDate = dailyLogs?.[selectedDate] || currentLog;
  const steps = logForDate?.steps || 0;
  const stepGoal = resolveGoals(userGoals).stepGoal;

  const actualStepPercent = stepGoal <= 0 ? 0 : Math.round((steps / stepGoal) * 100);
  const barPercent = Math.min(100, Math.max(0, actualStepPercent));
  const isGoalReached = stepGoal > 0 && steps >= stepGoal;

  const activities = useMemo(
    () => (Array.isArray(logForDate?.activities) ? logForDate.activities : []),
    [logForDate?.activities]
  );

  const workoutBurnKcal = useMemo(() => sumWorkoutBurn({ activities }), [activities]);

  return {
    steps,
    manualSteps: (logForDate?.stepEntries || [])
      .filter(entry => entry.source === 'manual')
      .reduce((sum, entry) => sum + entry.steps, 0),
    stepGoal,
    barPercent,
    actualStepPercent,
    isGoalReached,
    distanceKm: stepDistanceKm(steps).toFixed(1),
    stepBurnKcal: burnForSteps(steps),
    activeMinutes: stepActiveMinutes(steps),
    workoutBurnKcal,
    activities,
    addSteps,
    addWorkout,
    updateWorkout,
    removeWorkout,
  };
}
