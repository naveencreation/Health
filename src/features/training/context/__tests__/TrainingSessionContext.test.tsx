import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { TrainingSessionProvider } from '../TrainingSessionContext';
import { useTrainingSession } from '../../hooks/useTrainingSession';
import { RestNotificationService } from '@/services/training/restNotifications';
import { haptics } from '@/utils/haptics';

const hapticsMock = haptics as unknown as { impactMedium: jest.Mock; impactLight: jest.Mock };

jest.mock('@/utils/haptics', () => ({
  haptics: { impactLight: jest.fn(), impactMedium: jest.fn() },
}));

const mockSaveSession = jest.fn(async () => undefined);
const mockUpsertTrainingActivity = jest.fn();
const mockAdvanceRotation = jest.fn(async () => undefined);
let mockSessions: any[] = [];
let mockPrograms: any[] = [];
let mockActiveProgram: any = null;
let mockDailyLogs: Record<string, any> = {};
const BASE_SETTINGS = {
  defaultRestCompoundSec: 120,
  defaultRestIsolationSec: 90,
  restNotificationEnabled: true,
  vibrateAtRestEnd: false,
  weightStepKg: 2.5,
  rpeMode: 'off',
  weeklyWorkoutGoal: 4,
  keepScreenOn: true,
  bodyMapSex: 'male',
  addWorkoutKcalToBudget: false,
};
let mockSettings: any = BASE_SETTINGS;

jest.mock('@/context', () => ({
  useAuth: () => ({ currentUser: { id: 'u_test', isGuest: false } }),
  useGoals: () => ({ userGoals: { currentWeightKg: 75, weightUnit: 'kg' } }),
  useDailyLog: () => ({
    dailyLogs: mockDailyLogs,
    upsertTrainingActivity: mockUpsertTrainingActivity,
  }),
}));

jest.mock('../../hooks/useTraining', () => ({
  useTraining: () => ({
    sessions: mockSessions,
    routines: [],
    customExercises: [],
    programs: mockPrograms,
    activeProgram: mockActiveProgram,
    settings: mockSettings,
    exerciseOverrides: {},
    saveSession: mockSaveSession,
    advanceProgramRotation: mockAdvanceRotation,
    setExerciseOverride: jest.fn(async () => undefined),
  }),
}));

jest.mock('@/services/training/restNotifications', () => ({
  RestNotificationService: {
    scheduleRestEnd: jest.fn(async () => undefined),
    cancelRestEnd: jest.fn(async () => undefined),
  },
}));

describe('TrainingSessionContext', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    // A persisted live draft would hydrate into the next test and (correctly) block its start
    await AsyncStorage.clear();
    mockSessions = [];
    mockPrograms = [];
    mockActiveProgram = null;
    mockDailyLogs = {};
    mockSettings = BASE_SETTINGS;
  });

  const wrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <TrainingSessionProvider>{children}</TrainingSessionProvider>
  );

  it('starts an empty workout, logs sets, triggers auto-rest, and finishes with C2 calorie bridge', async () => {
    const { result } = await renderHook(() => useTrainingSession(), { wrapper });

    await waitFor(() => expect(result.current).not.toBeNull());

    await act(async () => {
      result.current.startEmptyWorkout('Upper A');
      result.current.addExercise({
        id: 'barbell-bench-press',
        slug: 'barbell-bench-press',
        name: 'Barbell Bench Press',
        exerciseType: 'weight_reps',
        equipment: 'Barbell',
        primaryMuscle: 'chest',
        secondaryMuscles: ['triceps'],
        level: 'Beginner',
        isCompound: true,
        defaultRestSec: 120,
        met: 6.0,
        aliases: ['bench'],
        steps: ['Press smoothly'],
        cues: ['Stack wrists'],
      });
    });

    const ex = result.current.draft!.exercises[0];
    expect(ex.restSec).toBe(120);

    const firstSetId = ex.sets[0].id;
    await act(async () => {
      result.current.updateSet(ex.uid, firstSetId, { weightKg: 80, reps: 8 });
      result.current.toggleSetDone(ex.uid, firstSetId);
    });

    expect(result.current.draft!.exercises[0].sets[0].done).toBe(true);
    expect(result.current.draft!.exercises[0].sets[0].edited).toBe(true);
    expect(result.current.draft!.restEndsAtMs).not.toBeNull();
    expect(RestNotificationService.scheduleRestEnd).toHaveBeenCalled();

    let finished: any;
    await act(async () => {
      finished = await result.current.finishWorkout('okay', 'Strong session');
    });

    expect(finished).not.toBeNull();
    expect(finished.totalVolumeKg).toBe(640);
    expect(finished.completedSets).toBe(1);
    expect(finished.bodyWeightKg).toBe(75);
    expect(mockSaveSession).toHaveBeenCalled();
    // The draft-only `edited` flag never reaches the saved (and synced) session
    expect(finished.exercises[0].sets[0]).not.toHaveProperty('edited');
    // The daily-log activity is written by TrainingContext.saveSession, not duplicated here
    expect(mockSaveSession).toHaveBeenCalledWith(expect.objectContaining({ id: finished.id }));
    expect(mockUpsertTrainingActivity).not.toHaveBeenCalled();
    expect(result.current.draft).toBeNull();
    expect(result.current.completedSummary).not.toBeNull();
  });

  it('supports supersets: only final superset exercise triggers rest', async () => {
    const { result } = await renderHook(() => useTrainingSession(), { wrapper });
    await waitFor(() => expect(result.current).not.toBeNull());

    await act(async () => {
      result.current.startEmptyWorkout('Arms');
      result.current.addExercise({
        id: 'barbell-curl',
        slug: 'barbell-curl',
        name: 'Barbell Curl',
        exerciseType: 'weight_reps',
        equipment: 'Barbell',
        primaryMuscle: 'biceps',
        secondaryMuscles: [],
        level: 'Beginner',
        isCompound: false,
        met: 4.5,
        aliases: [],
        steps: [],
        cues: [],
      });
      result.current.addExercise({
        id: 'triceps-pushdown',
        slug: 'triceps-pushdown',
        name: 'Triceps Pushdown',
        exerciseType: 'weight_reps',
        equipment: 'Cable',
        primaryMuscle: 'triceps',
        secondaryMuscles: [],
        level: 'Beginner',
        isCompound: false,
        met: 4.0,
        aliases: [],
        steps: [],
        cues: [],
      });
    });

    await act(async () => {
      result.current.toggleSupersetWithNext(0);
    });

    const exA = result.current.draft!.exercises[0];
    const exB = result.current.draft!.exercises[1];
    expect(exA.supersetGroup).toBe('A');
    expect(exB.supersetGroup).toBe('A');

    // Completing first member of superset A should NOT trigger rest
    await act(async () => {
      result.current.updateSet(exA.uid, exA.sets[0].id, { weightKg: 30, reps: 10 });
      result.current.toggleSetDone(exA.uid, exA.sets[0].id);
    });
    expect(result.current.draft!.restEndsAtMs).toBeNull();

    // Completing final member of superset A SHOULD trigger rest
    await act(async () => {
      result.current.updateSet(exB.uid, exB.sets[0].id, { weightKg: 25, reps: 12 });
      result.current.toggleSetDone(exB.uid, exB.sets[0].id);
    });
    expect(result.current.draft!.restEndsAtMs).not.toBeNull();
  });

  it('surfaces non-destructive suggestedTargets from routine history and honors set restOverrideSec', async () => {
    mockPrograms = [{ id: 'prog_5x5', progressionMode: 'linear', days: [] }];
    mockActiveProgram = {
      programId: 'prog_5x5',
      scheduleKind: 'rotation',
      weekdays: [],
      rotationIndex: 0,
      weekNumber: 1,
      startedAt: '2026-12-01T08:00:00.000Z',
    };
    mockSessions = [
      {
        id: 'prev_1',
        date: '2026-12-04',
        name: 'Workout A',
        startedAt: '2026-12-04T08:00:00.000Z',
        endedAt: '2026-12-04T08:45:00.000Z',
        durationSec: 2700,
        totalVolumeKg: 1000,
        completedSets: 3,
        estimatedGrossKcal: 200,
        estimatedNetKcal: 160,
        overlapStepsKcal: 0,
        countedKcal: 0,
        prCount: 0,
        updatedAt: '2026-12-04T08:45:00.000Z',
        exercises: [
          {
            uid: 'p1',
            exerciseId: 'bench-press',
            name: 'Barbell Bench Press',
            primaryMuscle: 'chest',
            exerciseType: 'weight_reps',
            restSec: 120,
            sets: [
              { id: 'ps1', kind: 'N', weightKg: 80, reps: 5, done: true },
              { id: 'ps2', kind: 'N', weightKg: 80, reps: 5, done: true },
              { id: 'ps3', kind: 'N', weightKg: 80, reps: 5, done: true },
            ],
          },
        ],
      },
    ];

    const { result } = await renderHook(() => useTrainingSession(), { wrapper });
    await waitFor(() => expect(result.current).not.toBeNull());

    await act(async () => {
      result.current.startFromRoutine({
        id: 'rtn_a',
        name: 'Linear A',
        archived: false,
        updatedAt: '2026-12-05T08:00:00.000Z',
        exercises: [
          {
            exerciseId: 'bench-press',
            sets: 3,
            repMin: 5,
            repMax: 5,
            restSec: 120,
            notes: 'Pause on chest',
          },
        ],
      });
    });

    const ex = result.current.draft!.exercises[0];
    expect(ex.notes).toBe('Pause on chest');
    // Sets preserve prior values without silently overwriting weightKg/reps
    expect(ex.sets[0].prevWeightKg).toBe(80);
    expect(ex.sets[0].prevReps).toBe(5);
    expect(ex.sets[0].weightKg).toBeUndefined();

    // Non-destructive linear progression suggestion is surfaced
    const suggestion = result.current.suggestedTargets[ex.uid];
    expect(suggestion).toBeDefined();
    expect(suggestion.targetWeightKg).toBe(82.5);
    expect(suggestion.targetReps).toBe(5);

    // Explicit apply updates pending sets
    await act(async () => {
      result.current.applyProgressionTarget(
        ex.uid,
        suggestion.targetWeightKg,
        suggestion.targetReps
      );
    });
    expect(result.current.draft!.exercises[0].sets[0].weightKg).toBe(82.5);

    // Individual set rest override takes precedence on toggleSetDone
    await act(async () => {
      result.current.updateSet(ex.uid, ex.sets[0].id, { restOverrideSec: 45 });
      result.current.toggleSetDone(ex.uid, ex.sets[0].id);
    });
    expect(result.current.draft!.restDurationSec).toBe(45);
  });

  describe('start conflicts, finishing and rest', () => {
    const bench = {
      id: 'barbell-bench-press',
      slug: 'barbell-bench-press',
      name: 'Barbell Bench Press',
      exerciseType: 'weight_reps',
      equipment: 'Barbell',
      primaryMuscle: 'chest',
      secondaryMuscles: [],
      level: 'Beginner',
      isCompound: true,
      defaultRestSec: 120,
      met: 6.0,
      aliases: [],
      steps: [],
      cues: [],
    } as any;

    const setup = async () => {
      const hook = await renderHook(() => useTrainingSession(), { wrapper });
      await waitFor(() => expect(hook.result.current).not.toBeNull());
      return hook;
    };

    const logOneSet = async (result: any) => {
      const ex = result.current.draft!.exercises[0];
      await act(async () => {
        result.current.updateSet(ex.uid, ex.sets[0].id, { weightKg: 60, reps: 5 });
        result.current.toggleSetDone(ex.uid, ex.sets[0].id);
      });
    };

    it('never replaces a live draft: a second start reports a conflict', async () => {
      const { result } = await setup();
      let first: any;
      let second: any;
      await act(async () => {
        first = result.current.startEmptyWorkout('One');
      });
      const draftId = result.current.draft!.id;
      await act(async () => {
        second = result.current.startEmptyWorkout('Two');
      });
      expect(first.status).toBe('started');
      expect(second.status).toBe('conflict');
      expect(second.current.id).toBe(draftId);
      expect(result.current.draft!.name).toBe('One');
    });

    it('starts with the given exercises and reports the draft as hydrated', async () => {
      const { result } = await setup();
      await waitFor(() => expect(result.current.draftHydrated).toBe(true));
      await act(async () => {
        result.current.startEmptyWorkout('Solo', [bench]);
      });
      expect(result.current.draft!.exercises.map(e => e.exerciseId)).toEqual([bench.id]);
    });

    it('opens on the first exercise when started with a list', async () => {
      const { result } = await setup();
      await waitFor(() => expect(result.current.draftHydrated).toBe(true));
      await act(async () => {
        result.current.startEmptyWorkout('Trio', [
          bench,
          { ...bench, id: 'ex-b' },
          { ...bench, id: 'ex-c' },
        ]);
      });
      expect(result.current.draft!.exercises).toHaveLength(3);
      expect(result.current.draft!.activeExerciseIndex).toBe(0);
    });

    it('stops adding exercises at 40 and says so', async () => {
      const { result } = await setup();
      await act(async () => {
        result.current.startEmptyWorkout('Big');
      });
      for (let i = 0; i < 40; i++) {
        await act(async () => {
          expect(result.current.addExercise({ ...bench, id: `ex-${i}` })).toBe(true);
        });
      }
      let added = true;
      await act(async () => {
        added = result.current.addExercise({ ...bench, id: 'ex-over' });
      });
      expect(added).toBe(false);
      expect(result.current.draft!.exercises).toHaveLength(40);
    });

    it('cancels the rest notification when the draft is discarded', async () => {
      const { result } = await setup();
      await act(async () => {
        result.current.startEmptyWorkout('One');
        result.current.addExercise(bench);
      });
      const id = result.current.draft!.id;
      await logOneSet(result);
      await act(async () => {
        await result.current.discardWorkout();
      });
      expect(RestNotificationService.cancelRestEnd).toHaveBeenCalledWith(id);
      expect(result.current.draft).toBeNull();
    });

    it('does not save a workout with no completed sets', async () => {
      const { result } = await setup();
      await act(async () => {
        result.current.startEmptyWorkout('Empty');
        result.current.addExercise(bench);
      });
      let res: any;
      let legacy: any;
      let atLast: any;
      await act(async () => {
        res = await result.current.finish();
        legacy = await result.current.finishWorkout();
        atLast = await result.current.finishAtLastCompletedSet();
      });
      expect(res.status).toBe('empty');
      expect(legacy).toBeNull();
      expect(atLast).toBeNull();
      expect(mockSaveSession).not.toHaveBeenCalled();
      expect(result.current.draft).not.toBeNull();
    });

    it('finishes once on a double tap and advances the scheduled rotation once', async () => {
      mockPrograms = [
        {
          id: 'prog',
          progressionMode: 'double',
          days: [
            { label: 'Push', routineId: 'rtn_push', exercises: ['barbell-bench-press'] },
            { label: 'Pull', routineId: 'rtn_pull', exercises: [] },
          ],
        },
      ];
      mockActiveProgram = {
        programId: 'prog',
        scheduleKind: 'rotation',
        weekdays: [],
        rotationIndex: 0,
        weekNumber: 1,
        startedAt: '2026-12-01T08:00:00.000Z',
      };
      const { result } = await setup();
      await act(async () => {
        result.current.startFromRoutine({
          id: 'rtn_push',
          name: 'Push',
          archived: false,
          updatedAt: '2026-12-01T00:00:00.000Z',
          exercises: [{ exerciseId: 'bench-press', sets: 1, repMin: 5, repMax: 5 }],
        });
      });
      await logOneSet(result);
      let results: any[] = [];
      await act(async () => {
        results = await Promise.all([result.current.finish(), result.current.finish()]);
      });
      expect(results.map(r => r.status).sort()).toEqual(['busy', 'saved']);
      expect(mockSaveSession).toHaveBeenCalledTimes(1);
      expect(mockAdvanceRotation).toHaveBeenCalledTimes(1);
    });

    it('leaves the rotation alone for freestyle sessions', async () => {
      mockPrograms = [
        {
          id: 'prog',
          progressionMode: 'double',
          days: [{ label: 'Push', routineId: 'rtn_push', exercises: [] }],
        },
      ];
      mockActiveProgram = {
        programId: 'prog',
        scheduleKind: 'rotation',
        weekdays: [],
        rotationIndex: 0,
        weekNumber: 1,
        startedAt: '2026-12-01T08:00:00.000Z',
      };
      const { result } = await setup();
      await act(async () => {
        result.current.startEmptyWorkout('Freestyle');
        result.current.addExercise(bench);
      });
      await logOneSet(result);
      await act(async () => {
        await result.current.finish();
      });
      expect(mockSaveSession).toHaveBeenCalledTimes(1);
      expect(mockAdvanceRotation).not.toHaveBeenCalled();
    });

    it('ends a backdated session at start + entered duration and uses both days step buckets', async () => {
      const bucketStart = new Date(2026, 11, 7, 0, 0, 0);
      const bucketEnd = new Date(2026, 11, 7, 1, 0, 0);
      mockDailyLogs = {
        '2026-12-07': {
          stepEntries: [
            {
              id: 'hc_midnight',
              source: 'health_connect',
              steps: 1000,
              caloriesBurned: 9999,
              startTime: bucketStart.toISOString(),
              endTime: bucketEnd.toISOString(),
            },
          ],
        },
      };
      const { result } = await setup();
      await act(async () => {
        // 23:30 + 45 min default duration -> ends 00:15 the next day
        result.current.startBackdatedWorkout('2026-12-06', '23:30');
        result.current.addExercise(bench);
      });
      await logOneSet(result);
      let res: any;
      await act(async () => {
        res = await result.current.finish();
      });
      expect(res.status).toBe('saved');
      const startMs = new Date(2026, 11, 6, 23, 30, 0).getTime();
      expect(Date.parse(res.session.endedAt)).toBe(startMs + 45 * 60 * 1000);
      expect(res.session.date).toBe('2026-12-06');
      // 15 of 60 minutes overlap a 1000-step (40 kcal) bucket -> 10 kcal, from steps not caloriesBurned
      expect(res.session.overlapStepsKcal).toBe(10);
    });

    it('ignores pause on a backdated draft', async () => {
      const { result } = await setup();
      await act(async () => {
        result.current.startBackdatedWorkout('2026-12-06', '10:00');
      });
      const before = result.current.draft!.paused;
      await act(async () => {
        result.current.togglePause();
      });
      expect(result.current.draft!.paused).toBe(before);
    });

    it('settles an expired rest while minimised and only buzzes when expanded in foreground', async () => {
      mockSettings = { ...BASE_SETTINGS, vibrateAtRestEnd: true };
      const { result } = await setup();
      await act(async () => {
        result.current.startEmptyWorkout('Rest');
        result.current.addExercise(bench);
      });
      jest.useFakeTimers();
      try {
        await act(async () => {
          result.current.minimize();
        });
        await logOneSet(result);
        expect(result.current.draft!.restEndsAtMs).not.toBeNull();
        await act(async () => {
          jest.advanceTimersByTime(125_000);
        });
        expect(result.current.draft!.restEndsAtMs).toBeNull();
        expect(result.current.draft!.restDoneAtMs).not.toBeNull();
        expect(hapticsMock.impactMedium).toHaveBeenCalledTimes(1); // only the set-done tap
      } finally {
        jest.useRealTimers();
      }
    });

    it('cancels the pending rest notification when reminders are turned off mid-rest', async () => {
      const { result, rerender } = await setup();
      await act(async () => {
        result.current.startEmptyWorkout('Rest');
        result.current.addExercise(bench);
      });
      await logOneSet(result);
      const id = result.current.draft!.id;
      (RestNotificationService.cancelRestEnd as jest.Mock).mockClear();
      mockSettings = { ...BASE_SETTINGS, restNotificationEnabled: false };
      await rerender({});
      expect(RestNotificationService.cancelRestEnd).toHaveBeenCalledWith(id);
    });
  });
});
