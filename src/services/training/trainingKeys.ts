import { ScopedBases, scopedKey } from '@/services/storage/keys';

/**
 * Pure registry of Training module storage bases and Firestore subcollection names.
 * Lives under `src/services/training/` so domain, sync, and feature layers never create import cycles.
 */
export const TrainingScopedBases = {
  sessions: ScopedBases.trainingSessions,
  routines: ScopedBases.trainingRoutines,
  customExercises: ScopedBases.trainingCustomExercises,
  gymProfiles: ScopedBases.trainingGymProfiles,
  meta: ScopedBases.trainingMeta,
  syncQueue: ScopedBases.trainingSyncQueue,
  liveDraft: ScopedBases.trainingLiveDraft,
} as const;

export const TRAINING_COLLECTIONS = {
  sessions: 'workoutSessions',
  routines: 'routines',
  customExercises: 'customExercises',
  gymProfiles: 'gymProfiles',
  meta: 'trainingMeta',
  metaDocId: 'state',
} as const;

export function trainingKeyForUser(
  baseKey: (typeof TrainingScopedBases)[keyof typeof TrainingScopedBases],
  uid?: string
): string {
  return scopedKey(baseKey, uid);
}
