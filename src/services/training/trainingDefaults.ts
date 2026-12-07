import { isWorkoutAddBackDefaultOn } from '@/services/domain/trainingMath';
import type { TrainingSettings } from '@/types/training';

/**
 * Single source of truth for default training settings. The add-back default depends on the
 * user's activity level (see `isWorkoutAddBackDefaultOn`); with no level it is off.
 */
export function buildDefaultTrainingSettings(
  activityLevel?: Parameters<typeof isWorkoutAddBackDefaultOn>[0],
  gender?: string
): TrainingSettings {
  return {
    defaultRestCompoundSec: 120,
    defaultRestIsolationSec: 90,
    restNotificationEnabled: true,
    vibrateAtRestEnd: true,
    weightStepKg: 2.5,
    weightStepLb: 5,
    rpeMode: 'off',
    weeklyWorkoutGoal: 3,
    muscleSetTarget: 10,
    keepScreenOn: true,
    bodyMapSex: gender === 'female' ? 'female' : 'male',
    addWorkoutKcalToBudget: isWorkoutAddBackDefaultOn(activityLevel),
  };
}
