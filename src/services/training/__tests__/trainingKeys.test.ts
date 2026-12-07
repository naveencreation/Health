import { logoutKeys, ScopedBases, scopedKey } from '@/services/storage/keys';
import { TRAINING_COLLECTIONS, TrainingScopedBases, trainingKeyForUser } from '../trainingKeys';

describe('trainingKeys', () => {
  it('aligns TrainingScopedBases with ScopedBases', () => {
    expect(TrainingScopedBases.sessions).toBe(ScopedBases.trainingSessions);
    expect(TrainingScopedBases.routines).toBe(ScopedBases.trainingRoutines);
    expect(TrainingScopedBases.customExercises).toBe(ScopedBases.trainingCustomExercises);
    expect(TrainingScopedBases.gymProfiles).toBe(ScopedBases.trainingGymProfiles);
    expect(TrainingScopedBases.meta).toBe(ScopedBases.trainingMeta);
    expect(TrainingScopedBases.syncQueue).toBe(ScopedBases.trainingSyncQueue);
    expect(TrainingScopedBases.liveDraft).toBe(ScopedBases.trainingLiveDraft);
  });

  it('scopes keys per user id cleanly', () => {
    expect(trainingKeyForUser(TrainingScopedBases.sessions, 'u1')).toBe(
      '@calori_u1_training_sessions_v1'
    );
    expect(trainingKeyForUser(TrainingScopedBases.liveDraft)).toBe(
      '@calori_guest_training_live_draft_v1'
    );
  });

  it('clears user live workout draft on logout while preserving guest isolation', () => {
    const keys = logoutKeys('user-42');
    expect(keys).toContain(scopedKey(ScopedBases.trainingLiveDraft, 'user-42'));
    expect(logoutKeys()).not.toContain(scopedKey(ScopedBases.trainingLiveDraft));
  });

  it('defines Firestore collection identifiers matching firestore.rules', () => {
    expect(TRAINING_COLLECTIONS).toEqual({
      sessions: 'workoutSessions',
      routines: 'routines',
      customExercises: 'customExercises',
      gymProfiles: 'gymProfiles',
      meta: 'trainingMeta',
      metaDocId: 'state',
    });
  });
});
