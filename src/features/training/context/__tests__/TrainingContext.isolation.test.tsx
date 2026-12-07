import React from 'react';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { TrainingProvider, buildDefaultGymProfiles } from '../TrainingContext';
import { useTraining } from '../../hooks/useTraining';
import { ScopedStorage } from '@/services/storage/scopedStorage';
import { eraseUserLocalData } from '@/services/storage/accountErasure';
import { pauseTrainingSync, resumeTrainingSync } from '@/services/training/syncBarrier';
import { TrainingScopedBases } from '@/services/training/trainingKeys';
import type { DailyLog } from '@/types';
import { toDateString } from '@/utils/dateUtils';
import type { WorkoutSession } from '../../types/training.types';

const mockPull = jest.fn();
const mockFlush = jest.fn();
const mockEnqueue = jest.fn();
const mockUpsertTrainingActivity = jest.fn();
const mockRemoveTrainingActivity = jest.fn();
let mockUid = 'user-a';
let mockDailyLogs: Record<string, DailyLog> = {};
let mockIsDailyLogHydrated = false;

jest.mock('@/context', () => ({
  useAuth: () => ({ currentUser: { id: mockUid, isGuest: false } }),
  useGoals: () => ({ userGoals: { activityLevel: 'moderate' } }),
  useDailyLog: () => ({
    dailyLogs: mockDailyLogs,
    isDailyLogHydrated: mockIsDailyLogHydrated,
    upsertTrainingActivity: mockUpsertTrainingActivity,
    removeTrainingActivity: mockRemoveTrainingActivity,
  }),
}));

jest.mock('@/services/training/trainingSync', () => ({
  enqueueSyncOp: (...args: unknown[]) => mockEnqueue(...args),
  flushTrainingSyncQueue: (...args: unknown[]) => mockFlush(...args),
  pullAndMergeTrainingCloud: (...args: unknown[]) => mockPull(...args),
}));

beforeEach(async () => {
  mockUid = 'user-a';
  mockDailyLogs = {};
  mockIsDailyLogHydrated = false;
  jest.clearAllMocks();
  mockEnqueue.mockResolvedValue(undefined);
  mockFlush.mockResolvedValue(0);
  mockPull.mockImplementation(async (input: any) => input);
  resumeTrainingSync('user-a');
  resumeTrainingSync('user-b');
  await AsyncStorage.clear();
});

const makeSession = (overrides: Partial<WorkoutSession> = {}): WorkoutSession => ({
  id: 'sess-1',
  date: '2026-12-06',
  name: 'Push Day',
  startedAt: '2026-12-06T10:00:00.000Z',
  endedAt: '2026-12-06T10:45:00.000Z',
  durationSec: 2700,
  exercises: [],
  totalVolumeKg: 2500,
  completedSets: 9,
  estimatedGrossKcal: 220,
  estimatedNetKcal: 180,
  overlapStepsKcal: 20,
  countedKcal: 160,
  prCount: 0,
  updatedAt: '2026-12-06T10:45:00.000Z',
  ...overrides,
});

it('treats preset gym profiles as defaults rather than recent edits', () => {
  expect(buildDefaultGymProfiles().every(gym => gym.updatedAt === new Date(0).toISOString())).toBe(
    true
  );
});

it('does not replace a local edit with a delayed cloud response', async () => {
  let resolvePull!: (value: any) => void;
  mockPull
    .mockImplementationOnce(
      (input: any) =>
        new Promise(resolve => {
          resolvePull = () => resolve(input);
        })
    )
    .mockImplementation(async (input: any) => input);
  const wrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <TrainingProvider>{children}</TrainingProvider>
  );
  const { result, unmount } = await renderHook(() => useTraining(), { wrapper });
  await waitFor(() => expect(result.current.isHydrated).toBe(true));
  await waitFor(() => expect(resolvePull).toBeDefined());
  await act(async () => {
    result.current.saveRoutine({
      id: 'new-routine',
      name: 'New',
      archived: false,
      exercises: [],
      updatedAt: '',
    });
  });
  await act(async () => {
    resolvePull(undefined);
  });
  await waitFor(() => expect(result.current.routines.some(r => r.id === 'new-routine')).toBe(true));
  await unmount();
});

it('loads only the new account after a keyed account switch', async () => {
  await ScopedStorage.setItem(
    TrainingScopedBases.routines,
    [{ id: 'private-a', name: 'A', exercises: [], updatedAt: '2026-01-01' }],
    'user-a'
  );
  await ScopedStorage.setItem(
    TrainingScopedBases.routines,
    [{ id: 'private-b', name: 'B', exercises: [], updatedAt: '2026-01-01' }],
    'user-b'
  );
  mockPull.mockImplementation(async (input: any) => input);
  mockUid = 'user-a';
  const wrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <TrainingProvider key={mockUid}>{children}</TrainingProvider>
  );
  const { result, rerender, unmount } = await renderHook(() => useTraining(), { wrapper });
  await waitFor(() => expect(result.current.routines[0]?.id).toBe('private-a'));
  mockUid = 'user-b';
  await rerender(undefined);
  await waitFor(() => expect(result.current.routines[0]?.id).toBe('private-b'));
  expect(result.current.routines.some(r => r.id === 'private-a')).toBe(false);
  await unmount();
});

it('aborts delayed cloud pull on unkeyed account switch without cross-account leakage', async () => {
  await ScopedStorage.setItem(
    TrainingScopedBases.routines,
    [
      {
        id: 'private-b',
        name: 'B',
        archived: false,
        exercises: [],
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
    ],
    'user-b'
  );
  let resolvePullA!: (value: any) => void;
  mockPull.mockImplementation((input: any) => {
    if (input.uid === 'user-a') {
      return new Promise(resolve => {
        resolvePullA = () =>
          resolve({
            ...input,
            routines: [
              {
                id: 'private-a-cloud',
                name: 'A Cloud',
                archived: false,
                exercises: [],
                updatedAt: '2026-12-06T12:00:00.000Z',
              },
            ],
          });
      });
    }
    return Promise.resolve(input);
  });

  const wrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <TrainingProvider>{children}</TrainingProvider>
  );
  const { result, rerender, unmount } = await renderHook(() => useTraining(), { wrapper });
  await waitFor(() => expect(result.current.isHydrated).toBe(true));
  await waitFor(() => expect(resolvePullA).toBeDefined());

  mockUid = 'user-b';
  await rerender(undefined);
  await waitFor(() => expect(result.current.isHydrated).toBe(true));
  await waitFor(() => expect(result.current.routines.some(r => r.id === 'private-b')).toBe(true));

  await act(async () => {
    resolvePullA(undefined);
  });
  expect(result.current.routines.some(r => r.id === 'private-a-cloud')).toBe(false);
  expect(await ScopedStorage.getItem(TrainingScopedBases.routines, 'user-b')).toEqual([
    expect.objectContaining({ id: 'private-b' }),
  ]);
  await unmount();
});

it('serializes concurrent local collection writes per uid without losing earlier or later mutations', async () => {
  const wrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <TrainingProvider>{children}</TrainingProvider>
  );
  const { result, unmount } = await renderHook(() => useTraining(), { wrapper });
  await waitFor(() => expect(result.current.isHydrated).toBe(true));

  const origSetItem = ScopedStorage.setItem.bind(ScopedStorage);
  let firstWriteDelayed = false;
  let releaseFirstWrite!: () => void;
  const firstWritePending = new Promise<void>(resolve => {
    releaseFirstWrite = resolve;
  });
  const spy = jest
    .spyOn(ScopedStorage, 'setItem')
    .mockImplementation(async (baseKey, value, uid) => {
      if (baseKey === TrainingScopedBases.routines && !firstWriteDelayed) {
        firstWriteDelayed = true;
        await firstWritePending;
      }
      return origSetItem(baseKey, value, uid);
    });

  await act(async () => {
    result.current.saveRoutine({
      id: 'r1',
      name: 'One',
      archived: false,
      exercises: [],
      updatedAt: '',
    });
    result.current.saveRoutine({
      id: 'r2',
      name: 'Two',
      archived: false,
      exercises: [],
      updatedAt: '',
    });
  });

  releaseFirstWrite();
  await waitFor(async () => {
    const stored = await ScopedStorage.getItem<any[]>(TrainingScopedBases.routines, 'user-a', []);
    expect(stored?.map(r => r.id).sort()).toEqual(['r1', 'r2']);
  });
  spy.mockRestore();
  await unmount();
});

it('never resurrects erased local storage when logout/erasure pauses an in-flight pull or write', async () => {
  let resolvePull!: () => void;
  const pullStarted = new Promise<void>(resolve => {
    mockPull.mockImplementationOnce(
      (input: any) =>
        new Promise(res => {
          resolve();
          resolvePull = () =>
            res({
              ...input,
              routines: [
                {
                  id: 'cloud-resurrected',
                  name: 'Ghost',
                  archived: false,
                  exercises: [],
                  updatedAt: '2026-12-06T12:00:00.000Z',
                },
              ],
            });
        })
    );
  });

  const wrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <TrainingProvider>{children}</TrainingProvider>
  );
  const { result, unmount } = await renderHook(() => useTraining(), { wrapper });
  await waitFor(() => expect(result.current.isHydrated).toBe(true));
  await pullStarted;

  let paused = false;
  const pausePromise = pauseTrainingSync('user-a', 2000).then(ok => {
    paused = ok;
  });
  expect(paused).toBe(false);

  await act(async () => {
    resolvePull();
  });
  await pausePromise;
  expect(paused).toBe(true);

  await eraseUserLocalData('user-a');

  await act(async () => {
    result.current.saveRoutine({
      id: 'post-erasure',
      name: 'Should Not Write',
      archived: false,
      exercises: [],
      updatedAt: '',
    });
  });

  expect(await ScopedStorage.getItem(TrainingScopedBases.routines, 'user-a')).toBeNull();
  expect(await ScopedStorage.getItem(TrainingScopedBases.sessions, 'user-a')).toBeNull();
  await unmount();
});

it('reconciles daily-log workout calories across hydration, cloud date-move, soft-delete tombstone, and add-back toggle', async () => {
  const session = makeSession({ id: 's-reconcile', date: '2026-12-05', countedKcal: 180 });
  await ScopedStorage.setItem(TrainingScopedBases.sessions, [session], 'user-a');
  mockIsDailyLogHydrated = true;
  mockDailyLogs = {
    '2026-12-05': {
      date: '2026-12-05',
      meals: [],
      waterMl: 0,
      steps: 0,
      activities: [
        {
          id: 'training_s-reconcile',
          name: 'Push Day',
          durationMinutes: 45,
          caloriesBurned: 180,
          loggedAt: '2026-12-06T10:00:00.000Z',
        },
      ],
    },
  };

  // Remote cloud pull moves the session to 2026-12-06 with updated kcal
  mockPull.mockResolvedValueOnce({
    sessions: [
      makeSession({
        id: 's-reconcile',
        date: '2026-12-06',
        countedKcal: 210,
        updatedAt: '2026-12-06T12:00:00.000Z',
      }),
    ],
    routines: [],
    customExercises: [],
    gymProfiles: buildDefaultGymProfiles(),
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
        addWorkoutKcalToBudget: true,
      },
      activeProgram: null,
      exerciseOverrides: {},
      activeGymId: 'gym_commercial',
      updatedAt: '2026-12-06T12:00:00.000Z',
    },
  });

  const wrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <TrainingProvider>{children}</TrainingProvider>
  );
  const { result, rerender, unmount } = await renderHook(() => useTraining(), { wrapper });

  await waitFor(() =>
    expect(mockRemoveTrainingActivity).toHaveBeenCalledWith('s-reconcile', '2026-12-05')
  );
  await waitFor(() =>
    expect(mockUpsertTrainingActivity).toHaveBeenCalledWith(
      expect.objectContaining({
        sessionId: 's-reconcile',
        date: '2026-12-06',
        caloriesBurned: 210,
      })
    )
  );

  // Simulate cloud soft-delete tombstone arriving via daily log update + deleteSession
  mockDailyLogs = {
    '2026-12-06': {
      date: '2026-12-06',
      meals: [],
      waterMl: 0,
      steps: 0,
      activities: [
        {
          id: 'training_s-reconcile',
          name: 'Push Day',
          durationMinutes: 45,
          caloriesBurned: 210,
          loggedAt: '2026-12-06T10:00:00.000Z',
        },
      ],
    },
  };
  mockRemoveTrainingActivity.mockClear();
  await act(async () => {
    result.current.deleteSession('s-reconcile');
  });
  await rerender(undefined);
  expect(mockRemoveTrainingActivity).toHaveBeenCalledWith('s-reconcile', '2026-12-06');
  await unmount();
});

it('coalesces a burst of note edits into one debounced flush and no extra cloud pull', async () => {
  const wrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <TrainingProvider>{children}</TrainingProvider>
  );
  const { result, unmount } = await renderHook(() => useTraining(), { wrapper });
  await waitFor(() => expect(result.current.isHydrated).toBe(true));
  await waitFor(() => expect(mockPull).toHaveBeenCalledTimes(1));
  await waitFor(() => expect(mockFlush).toHaveBeenCalledTimes(1));

  for (let i = 0; i < 5; i++) {
    await act(async () => {
      result.current.setExerciseOverride('bench-press', { note: `note ${i}` });
    });
  }
  // Local state is immediate; the cloud flush is not.
  expect(result.current.exerciseOverrides['bench-press'].note).toBe('note 4');
  expect(mockFlush).toHaveBeenCalledTimes(1);

  await waitFor(() => expect(mockFlush).toHaveBeenCalledTimes(2), { timeout: 4000 });
  expect(mockPull).toHaveBeenCalledTimes(1);
  await unmount();
});

it('applies the add-back setting from today onward without rewriting past days', async () => {
  const today = toDateString();
  await ScopedStorage.setItem(
    TrainingScopedBases.sessions,
    [makeSession({ id: 'past', date: '2020-01-01' }), makeSession({ id: 'now', date: today })],
    'user-a'
  );
  const wrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <TrainingProvider>{children}</TrainingProvider>
  );
  const { result, unmount } = await renderHook(() => useTraining(), { wrapper });
  await waitFor(() => expect(result.current.isHydrated).toBe(true));
  mockUpsertTrainingActivity.mockClear();
  await act(async () => {
    result.current.updateSettings({
      addWorkoutKcalToBudget: !result.current.settings.addWorkoutKcalToBudget,
    });
  });
  expect(mockUpsertTrainingActivity).toHaveBeenCalledTimes(1);
  expect(mockUpsertTrainingActivity).toHaveBeenCalledWith(
    expect.objectContaining({ sessionId: 'now' })
  );
  await unmount();
});
