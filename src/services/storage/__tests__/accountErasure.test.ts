import AsyncStorage from '@react-native-async-storage/async-storage';
import { eraseUserLocalData, userOwnedRawKeys } from '../accountErasure';
import { ScopedStorage } from '../scopedStorage';
import { ScopedBases } from '../keys';

describe('userOwnedRawKeys', () => {
  it('matches this uid insight and scan keys only', () => {
    const keys = [
      '@calori_ria_daily_insight_abc_2026-01-01',
      '@calori_ai_scans_2026-01-01_abc',
      '@calori_ria_daily_insight_other_2026-01-01',
      '@calori_ai_scans_2026-01-01_other',
      '@calori_ai_scans_2026-01-01_xabc',
      '@calori_daily_logs_abc',
    ];
    expect(userOwnedRawKeys(keys, 'abc')).toEqual([
      '@calori_ria_daily_insight_abc_2026-01-01',
      '@calori_ai_scans_2026-01-01_abc',
    ]);
  });

  it('handles uids needing encoding or sanitizing', () => {
    const uid = 'a b@c';
    const keys = [
      `@calori_ria_daily_insight_${encodeURIComponent(uid)}_2026-01-01`,
      '@calori_ai_scans_2026-01-01_a_b_c',
    ];
    expect(userOwnedRawKeys(keys, uid)).toEqual(keys);
  });
});

it('erases all training scoped keys for the deleted account without touching another account or guest', async () => {
  await ScopedStorage.setItem(ScopedBases.trainingSessions, [{ id: 'one' }], 'erase-user');
  await ScopedStorage.setItem(ScopedBases.trainingRoutines, [{ id: 'r1' }], 'erase-user');
  await ScopedStorage.setItem(ScopedBases.trainingCustomExercises, [{ id: 'c1' }], 'erase-user');
  await ScopedStorage.setItem(ScopedBases.trainingGymProfiles, [{ id: 'g1' }], 'erase-user');
  await ScopedStorage.setItem(ScopedBases.trainingMeta, { activeGymId: 'g1' }, 'erase-user');
  await ScopedStorage.setItem(ScopedBases.trainingSyncQueue, [{ id: 'pending' }], 'erase-user');
  await ScopedStorage.setItem(ScopedBases.trainingLiveDraft, { id: 'draft' }, 'erase-user');

  await ScopedStorage.setItem(ScopedBases.trainingSessions, [{ id: 'other' }], 'other-user');
  await ScopedStorage.setItem(ScopedBases.trainingLiveDraft, { id: 'guest-draft' }, 'guest');

  await eraseUserLocalData('erase-user');

  expect(await ScopedStorage.getItem(ScopedBases.trainingSessions, 'erase-user')).toBeNull();
  expect(await ScopedStorage.getItem(ScopedBases.trainingRoutines, 'erase-user')).toBeNull();
  expect(await ScopedStorage.getItem(ScopedBases.trainingCustomExercises, 'erase-user')).toBeNull();
  expect(await ScopedStorage.getItem(ScopedBases.trainingGymProfiles, 'erase-user')).toBeNull();
  expect(await ScopedStorage.getItem(ScopedBases.trainingMeta, 'erase-user')).toBeNull();
  expect(await ScopedStorage.getItem(ScopedBases.trainingSyncQueue, 'erase-user')).toBeNull();
  expect(await ScopedStorage.getItem(ScopedBases.trainingLiveDraft, 'erase-user')).toBeNull();

  expect(await ScopedStorage.getItem(ScopedBases.trainingSessions, 'other-user')).toEqual([
    { id: 'other' },
  ]);
  expect(await ScopedStorage.getItem(ScopedBases.trainingLiveDraft, 'guest')).toEqual({
    id: 'guest-draft',
  });
  await AsyncStorage.clear();
});
