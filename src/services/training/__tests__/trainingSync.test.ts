import { ScopedStorage } from '@/services/storage/scopedStorage';
import { pauseTrainingSync, resumeTrainingSync } from '../syncBarrier';
import { TrainingScopedBases } from '../trainingKeys';
import {
  enqueueSyncOp,
  flushTrainingSyncQueue,
  mergeByUpdatedAt,
  pullAndMergeTrainingCloud,
} from '../trainingSync';

describe('trainingSync', () => {
  beforeEach(async () => {
    resumeTrainingSync('u1');
    resumeTrainingSync('demo_1');
    await ScopedStorage.clearUserScope('u1');
    await ScopedStorage.clearUserScope('demo_1');
  });

  it('retains an operation when its entity is absent from the sync snapshot', async () => {
    const op = {
      entity: 'routines' as const,
      id: 'missing',
      op: 'upsert' as const,
      updatedAt: '2026-12-06T10:00:00.000Z',
    };
    await enqueueSyncOp('u1', op);
    await flushTrainingSyncQueue({
      user: { id: 'u1' },
      uid: 'u1',
      sessions: [],
      routines: [],
      customExercises: [],
      gymProfiles: [],
      meta: {
        settings: {} as any,
        activeProgram: null,
        exerciseOverrides: {},
        activeGymId: 'gym',
        updatedAt: op.updatedAt,
      },
      adapter: { putDoc: jest.fn(), listDocs: jest.fn() },
    });
    expect(await ScopedStorage.getItem(TrainingScopedBases.syncQueue, 'u1', [])).toEqual([
      expect.objectContaining(op),
    ]);
  });

  it('preserves concurrent enqueues', async () => {
    const ops = ['a', 'b'].map(id => ({
      entity: 'routines' as const,
      id,
      op: 'upsert' as const,
      updatedAt: '2026-12-06T10:00:00.000Z',
    }));
    await Promise.all(ops.map(op => enqueueSyncOp('u1', op)));
    expect(await ScopedStorage.getItem(TrainingScopedBases.syncQueue, 'u1', [])).toEqual(
      ops.map(op => expect.objectContaining(op))
    );
  });

  it('does not acknowledge a replacement queued while the same timestamp is uploading', async () => {
    const op = {
      entity: 'routines' as const,
      id: 'r1',
      op: 'upsert' as const,
      updatedAt: '2026-12-06T10:00:00.000Z',
    };
    await enqueueSyncOp('u1', op);
    let release!: () => void;
    let started!: () => void;
    const begun = new Promise<void>(resolve => {
      started = resolve;
    });
    const pending = new Promise<void>(resolve => {
      release = resolve;
    });
    const flush = flushTrainingSyncQueue({
      user: { id: 'u1' },
      uid: 'u1',
      sessions: [],
      routines: [
        { id: 'r1', name: 'First', archived: false, exercises: [], updatedAt: op.updatedAt },
      ],
      customExercises: [],
      gymProfiles: [],
      meta: {
        settings: {} as any,
        activeProgram: null,
        exerciseOverrides: {},
        activeGymId: 'gym',
        updatedAt: op.updatedAt,
      },
      adapter: {
        putDoc: async () => {
          started();
          await pending;
        },
        listDocs: jest.fn(),
      },
    });
    await begun;
    await enqueueSyncOp('u1', op);
    release();
    await flush;
    expect(await ScopedStorage.getItem(TrainingScopedBases.syncQueue, 'u1', [])).toEqual([
      expect.objectContaining(op),
    ]);
  });

  it('retains an operation when the available entity is older than the queued change', async () => {
    const op = {
      entity: 'routines' as const,
      id: 'r1',
      op: 'upsert' as const,
      updatedAt: '2026-12-06T11:00:00.000Z',
    };
    await enqueueSyncOp('u1', op);
    const putDoc = jest.fn();
    await flushTrainingSyncQueue({
      user: { id: 'u1' },
      uid: 'u1',
      sessions: [],
      routines: [
        {
          id: 'r1',
          name: 'Old',
          archived: false,
          exercises: [],
          updatedAt: '2026-12-06T10:00:00.000Z',
        },
      ],
      customExercises: [],
      gymProfiles: [],
      meta: {
        settings: {} as any,
        activeProgram: null,
        exerciseOverrides: {},
        activeGymId: 'gym',
        updatedAt: op.updatedAt,
      },
      adapter: { putDoc, listDocs: jest.fn() },
    });
    expect(putDoc).not.toHaveBeenCalled();
    expect(await ScopedStorage.getItem(TrainingScopedBases.syncQueue, 'u1', [])).toEqual([
      expect.objectContaining(op),
    ]);
  });

  it('merges documents per-id by newest ISO updatedAt and preserves soft-delete tombstones', () => {
    const merged = mergeByUpdatedAt(
      [
        { id: 's1', updatedAt: '2026-12-06T10:00:00.000Z', deleted: false },
        { id: 's2', updatedAt: '2026-12-06T12:00:00.000Z', deleted: true },
      ],
      [
        { id: 's1', updatedAt: '2026-12-06T11:00:00.000Z', deleted: true },
        { id: 's2', updatedAt: '2026-12-06T09:00:00.000Z', deleted: false },
      ]
    );
    expect(merged.find(x => x.id === 's1')?.deleted).toBe(true);
    expect(merged.find(x => x.id === 's2')?.deleted).toBe(true);
  });

  it('performs zero Firestore calls for guest and demo_ accounts', async () => {
    const putDoc = jest.fn();
    const listDocs = jest.fn();

    await enqueueSyncOp('demo_1', {
      entity: 'routines',
      id: 'r1',
      op: 'upsert',
      updatedAt: '2026-12-06T10:00:00.000Z',
    });

    const flushedDemo = await flushTrainingSyncQueue({
      user: { id: 'demo_1' },
      uid: 'demo_1',
      sessions: [],
      routines: [],
      customExercises: [],
      gymProfiles: [],
      meta: {
        settings: {} as any,
        activeProgram: null,
        exerciseOverrides: {},
        activeGymId: 'gym_commercial',
        updatedAt: '2026-12-06T10:00:00.000Z',
      },
      adapter: { putDoc, listDocs },
    });

    expect(flushedDemo).toBe(0);
    expect(putDoc).not.toHaveBeenCalled();

    await pullAndMergeTrainingCloud({
      user: { id: 'guest', isGuest: true },
      uid: null,
      sessions: [],
      routines: [],
      customExercises: [],
      gymProfiles: [],
      meta: {
        settings: {} as any,
        activeProgram: null,
        exerciseOverrides: {},
        activeGymId: 'gym_commercial',
        updatedAt: '2026-12-06T10:00:00.000Z',
      },
      adapter: { putDoc, listDocs },
    });
    expect(listDocs).not.toHaveBeenCalled();
  });

  it('queues and flushes dirty entities for authenticated accounts and clears queue on success', async () => {
    const putDoc = jest.fn().mockResolvedValue(undefined);
    const listDocs = jest.fn().mockResolvedValue([]);

    await enqueueSyncOp('u1', {
      entity: 'routines',
      id: 'r1',
      op: 'upsert',
      updatedAt: '2026-12-06T10:00:00.000Z',
    });

    const count = await flushTrainingSyncQueue({
      user: { id: 'u1' },
      uid: 'u1',
      sessions: [],
      routines: [
        {
          id: 'r1',
          name: 'Push Day',
          archived: false,
          exercises: [],
          updatedAt: '2026-12-06T10:00:00.000Z',
        },
      ],
      customExercises: [],
      gymProfiles: [],
      meta: {
        settings: {} as any,
        activeProgram: null,
        exerciseOverrides: {},
        activeGymId: 'gym_commercial',
        updatedAt: '2026-12-06T10:00:00.000Z',
      },
      adapter: { putDoc, listDocs },
    });

    expect(count).toBe(1);
    expect(putDoc).toHaveBeenCalledTimes(1);
    const remaining = await ScopedStorage.getItem(TrainingScopedBases.syncQueue, 'u1', []);
    expect(remaining).toEqual([]);
  });

  it('refuses to enqueue, flush, or pull when training sync is paused for logout/erasure', async () => {
    const putDoc = jest.fn().mockResolvedValue(undefined);
    const listDocs = jest.fn().mockResolvedValue([]);
    await pauseTrainingSync('u1');

    await enqueueSyncOp('u1', {
      entity: 'routines',
      id: 'r_blocked',
      op: 'upsert',
      updatedAt: '2026-12-06T10:00:00.000Z',
    });
    expect(await ScopedStorage.getItem(TrainingScopedBases.syncQueue, 'u1', [])).toEqual([]);

    const flushed = await flushTrainingSyncQueue({
      user: { id: 'u1' },
      uid: 'u1',
      sessions: [],
      routines: [
        {
          id: 'r_blocked',
          name: 'Blocked',
          archived: false,
          exercises: [],
          updatedAt: '2026-12-06T10:00:00.000Z',
        },
      ],
      customExercises: [],
      gymProfiles: [],
      meta: {
        settings: {} as any,
        activeProgram: null,
        exerciseOverrides: {},
        activeGymId: 'gym_commercial',
        updatedAt: '2026-12-06T10:00:00.000Z',
      },
      adapter: { putDoc, listDocs },
    });
    expect(flushed).toBe(0);
    expect(putDoc).not.toHaveBeenCalled();

    await pullAndMergeTrainingCloud({
      user: { id: 'u1' },
      uid: 'u1',
      sessions: [],
      routines: [],
      customExercises: [],
      gymProfiles: [],
      meta: {
        settings: {} as any,
        activeProgram: null,
        exerciseOverrides: {},
        activeGymId: 'gym_commercial',
        updatedAt: '2026-12-06T10:00:00.000Z',
      },
      adapter: { putDoc, listDocs },
    });
    expect(listDocs).not.toHaveBeenCalled();
    resumeTrainingSync('u1');
  });

  it('does not rewrite syncQueue after pauseTrainingSync blocks mid-flush', async () => {
    const op = {
      entity: 'routines' as const,
      id: 'r1',
      op: 'upsert' as const,
      updatedAt: '2026-12-06T10:00:00.000Z',
    };
    await enqueueSyncOp('u1', op);
    let releasePut!: () => void;
    let startedPut!: () => void;
    const putStarted = new Promise<void>(resolve => {
      startedPut = resolve;
    });
    const putPending = new Promise<void>(resolve => {
      releasePut = resolve;
    });

    const flushPromise = flushTrainingSyncQueue({
      user: { id: 'u1' },
      uid: 'u1',
      sessions: [],
      routines: [
        {
          id: 'r1',
          name: 'Push Day',
          archived: false,
          exercises: [],
          updatedAt: op.updatedAt,
        },
      ],
      customExercises: [],
      gymProfiles: [],
      meta: {
        settings: {} as any,
        activeProgram: null,
        exerciseOverrides: {},
        activeGymId: 'gym_commercial',
        updatedAt: op.updatedAt,
      },
      adapter: {
        putDoc: async () => {
          startedPut();
          await putPending;
        },
        listDocs: jest.fn(),
      },
    });

    await putStarted;
    const pausePromise = pauseTrainingSync('u1', 2000);
    // Simulate key removal after pause is requested? Actually pause waits for flush;
    // verify putDoc completes and blocked state skips rewriting syncQueue after erasure.
    await ScopedStorage.clearUserScope('u1');
    releasePut();
    await flushPromise;
    expect(await pausePromise).toBe(true);
    expect(await ScopedStorage.getItem(TrainingScopedBases.syncQueue, 'u1')).toBeNull();
    resumeTrainingSync('u1');
  });

  it('serializes concurrent flushTrainingSyncQueue calls for the same uid', async () => {
    await enqueueSyncOp('u1', {
      entity: 'routines',
      id: 'r1',
      op: 'upsert',
      updatedAt: '2026-12-06T10:00:00.000Z',
    });
    const putDoc = jest
      .fn()
      .mockImplementation(() => new Promise<void>(resolve => setTimeout(resolve, 10)));
    const input = {
      user: { id: 'u1' },
      uid: 'u1',
      sessions: [],
      routines: [
        {
          id: 'r1',
          name: 'Push Day',
          archived: false,
          exercises: [],
          updatedAt: '2026-12-06T10:00:00.000Z',
        },
      ],
      customExercises: [],
      gymProfiles: [],
      meta: {
        settings: {} as any,
        activeProgram: null,
        exerciseOverrides: {},
        activeGymId: 'gym_commercial',
        updatedAt: '2026-12-06T10:00:00.000Z',
      },
      adapter: { putDoc, listDocs: jest.fn() },
    };

    const [a, b] = await Promise.all([
      flushTrainingSyncQueue(input),
      flushTrainingSyncQueue(input),
    ]);
    expect(a + b).toBe(1);
    expect(putDoc).toHaveBeenCalledTimes(1);
  });

  it('merges workoutSessions with bodyWeightKg, prRecords, and meta fields via LWW', async () => {
    const remoteSession = {
      id: 's1',
      date: '2026-12-06',
      name: 'Upper',
      startedAt: '2026-12-06T10:00:00.000Z',
      endedAt: '2026-12-06T10:45:00.000Z',
      durationSec: 2700,
      exercises: [],
      totalVolumeKg: 2000,
      completedSets: 10,
      estimatedGrossKcal: 200,
      estimatedNetKcal: 160,
      overlapStepsKcal: 0,
      countedKcal: 160,
      prCount: 1,
      bodyWeightKg: 75,
      prRecords: [
        {
          kind: 'weight',
          exerciseId: 'bench-press',
          exerciseName: 'Bench Press',
          setId: 'set1',
          weightKg: 100,
          reps: 5,
          value: 100,
        },
      ],
      updatedAt: '2026-12-06T12:00:00.000Z',
    };
    const merged = await pullAndMergeTrainingCloud({
      user: { id: 'u1' },
      uid: 'u1',
      sessions: [
        {
          ...(remoteSession as any),
          bodyWeightKg: 74,
          prRecords: [],
          updatedAt: '2026-12-06T10:45:00.000Z',
        },
      ],
      routines: [],
      customExercises: [],
      gymProfiles: [],
      meta: {
        settings: {
          defaultRestCompoundSec: 120,
          defaultRestIsolationSec: 90,
          restNotificationEnabled: true,
          vibrateAtRestEnd: true,
          weightStepKg: 2.5,
          rpeMode: 'off',
          weeklyWorkoutGoal: 3,
          keepScreenOn: true,
          bodyMapSex: 'male',
          addWorkoutKcalToBudget: false,
        },
        activeProgram: null,
        exerciseOverrides: {},
        activeGymId: 'gym_commercial',
        updatedAt: '2026-12-06T10:00:00.000Z',
      },
      adapter: {
        putDoc: jest.fn(),
        listDocs: jest.fn(async (_uid, col) => {
          if (col === 'workoutSessions') return [remoteSession];
          if (col === 'trainingMeta') {
            return [
              {
                settings: {
                  defaultRestCompoundSec: 120,
                  defaultRestIsolationSec: 90,
                  restNotificationEnabled: true,
                  vibrateAtRestEnd: true,
                  weightStepKg: 2.5,
                  weightStepLb: 5,
                  muscleSetTarget: 12,
                  rpeMode: 'rpe',
                  weeklyWorkoutGoal: 4,
                  keepScreenOn: true,
                  bodyMapSex: 'male',
                  addWorkoutKcalToBudget: true,
                },
                activeProgram: {
                  programId: 'ppl',
                  scheduleKind: 'weekdays',
                  weekdays: [1, 3],
                  routineWeekdays: { '1': 'r1' },
                  rotationIndex: 0,
                  weekNumber: 1,
                  startedAt: '2026-12-01T00:00:00.000Z',
                },
                exerciseOverrides: {},
                activeGymId: 'gym_commercial',
                updatedAt: '2026-12-06T13:00:00.000Z',
              },
            ];
          }
          return [];
        }),
      },
    });
    expect(merged.sessions[0]?.bodyWeightKg).toBe(75);
    expect(merged.sessions[0]?.prRecords).toHaveLength(1);
    expect(merged.meta.settings.weightStepLb).toBe(5);
    expect(merged.meta.settings.muscleSetTarget).toBe(12);
    expect(merged.meta.activeProgram?.routineWeekdays).toEqual({ '1': 'r1' });
  });

  it('drops permanently rejected permission-denied ops while keeping transient offline ops', async () => {
    const q1 = await enqueueSyncOp('u1', {
      entity: 'routines',
      id: 'r_bad',
      op: 'upsert',
      updatedAt: '2026-12-06T14:00:00.000Z',
    });
    const q2 = await enqueueSyncOp('u1', {
      entity: 'routines',
      id: 'r_net',
      op: 'upsert',
      updatedAt: '2026-12-06T14:01:00.000Z',
    });
    expect(q1).toBe(1);
    expect(q2).toBe(2);

    await flushTrainingSyncQueue({
      user: { id: 'u1' },
      uid: 'u1',
      sessions: [],
      routines: [
        {
          id: 'r_bad',
          name: 'Bad',
          archived: false,
          exercises: [],
          updatedAt: '2026-12-06T14:00:00.000Z',
        },
        {
          id: 'r_net',
          name: 'Net',
          archived: false,
          exercises: [],
          updatedAt: '2026-12-06T14:01:00.000Z',
        },
      ],
      customExercises: [],
      gymProfiles: [],
      meta: {
        settings: {} as any,
        activeProgram: null,
        exerciseOverrides: {},
        activeGymId: 'gym_commercial',
        updatedAt: '2026-12-06T14:01:00.000Z',
      },
      adapter: {
        putDoc: async (_uid, _col, docId) => {
          if (docId === 'r_bad') throw { code: 'firestore/permission-denied' };
          throw new Error('network-offline');
        },
        listDocs: jest.fn(),
      },
    });

    const remaining = await ScopedStorage.getItem<any[]>(TrainingScopedBases.syncQueue, 'u1', []);
    expect(remaining?.map(item => item.id)).toEqual(['r_net']);
  });
  it('an empty cloud pull never wipes migrated local data (merge, not replace)', async () => {
    const local = {
      id: 'r_local',
      name: 'Migrated',
      archived: false,
      exercises: [],
      updatedAt: '2026-12-06T14:00:00.000Z',
    };
    const merged = await pullAndMergeTrainingCloud({
      user: { id: 'u1' },
      uid: 'u1',
      sessions: [],
      routines: [local],
      customExercises: [],
      gymProfiles: [],
      meta: {
        settings: {} as any,
        activeProgram: null,
        exerciseOverrides: {},
        activeGymId: 'gym_commercial',
        updatedAt: '2026-12-06T14:00:00.000Z',
      },
      adapter: { putDoc: jest.fn(), listDocs: jest.fn(async () => []) },
    });
    expect(merged.routines).toEqual([local]);
    expect(merged.meta.updatedAt).toBe('2026-12-06T14:00:00.000Z');
  });
});
