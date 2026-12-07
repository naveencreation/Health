import { ScopedStorage } from '@/services/storage/scopedStorage';
import { resumeTrainingSync } from '../syncBarrier';
import { TrainingScopedBases } from '../trainingKeys';
import { migrateGuestTrainingToAccount } from '../trainingMigration';

describe('migrateGuestTrainingToAccount', () => {
  beforeEach(async () => {
    resumeTrainingSync('new-uid');
    await ScopedStorage.clearUserScope('guest');
    await ScopedStorage.clearUserScope('new-uid');
  });

  it('moves guest training data to the new uid and queues it for upload', async () => {
    const t = '2026-12-06T10:00:00.000Z';
    await ScopedStorage.setItem(
      TrainingScopedBases.sessions,
      [{ id: 's1', updatedAt: t }],
      'guest'
    );
    await ScopedStorage.setItem(
      TrainingScopedBases.routines,
      [{ id: 'r1', updatedAt: t }],
      'guest'
    );
    await ScopedStorage.setItem(
      TrainingScopedBases.gymProfiles,
      [
        { id: 'gym_commercial', updatedAt: new Date(0).toISOString() },
        { id: 'g2', updatedAt: t },
      ],
      'guest'
    );
    await ScopedStorage.setItem(TrainingScopedBases.meta, { settings: {}, updatedAt: t }, 'guest');
    await ScopedStorage.setItem(TrainingScopedBases.liveDraft, { id: 'draft' }, 'guest');

    const queued = await migrateGuestTrainingToAccount('new-uid');

    expect(queued).toBe(4);
    expect(await ScopedStorage.getItem(TrainingScopedBases.sessions, 'new-uid', [])).toEqual([
      { id: 's1', updatedAt: t },
    ]);
    expect(await ScopedStorage.getItem(TrainingScopedBases.liveDraft, 'new-uid', null)).toEqual({
      id: 'draft',
    });
    const queue = await ScopedStorage.getItem<any[]>(TrainingScopedBases.syncQueue, 'new-uid', []);
    expect(queue!.map(q => `${q.entity}:${q.id}`).sort()).toEqual([
      'gymProfiles:g2',
      'routines:r1',
      'trainingMeta:state',
      'workoutSessions:s1',
    ]);
    expect(await ScopedStorage.getItem(TrainingScopedBases.sessions, 'guest', null)).toBeNull();
  });

  it('does nothing when the guest has no training data', async () => {
    expect(await migrateGuestTrainingToAccount('new-uid')).toBe(0);
    expect(await ScopedStorage.getItem(TrainingScopedBases.syncQueue, 'new-uid', [])).toEqual([]);
  });
});
