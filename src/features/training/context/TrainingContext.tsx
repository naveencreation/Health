import React, { createContext, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useAuth, useDailyLog, useGoals } from '@/context';
import { ScopedStorage } from '@/services/storage/scopedStorage';
import { isSyncableUid } from '@/services/sync/canSync';
import { TrainingScopedBases } from '@/services/training/trainingKeys';
import {
  enqueueSyncOp,
  flushTrainingSyncQueue,
  pullAndMergeTrainingCloud,
} from '@/services/training/trainingSync';
import { buildDefaultTrainingSettings } from '@/services/training/trainingDefaults';
import { PROGRAM_TEMPLATES } from '../data/programTemplates';
import {
  beginTrainingSync,
  isTrainingSyncBlocked,
  resumeTrainingSync,
} from '@/services/training/syncBarrier';
import { reconcileTrainingActivities } from '../services/reconcileTrainingActivities';
import { registerRiaCatalogue } from '../services/registerRiaCatalogue';
import { applyAddBackCutoff } from '../services/addBackCutoff';
import { toDateString } from '@/utils/dateUtils';
import {
  ActiveProgramState,
  ExerciseDefinition,
  ExerciseUserOverride,
  GymProfile,
  Routine,
  TrainingMetaState,
  TrainingProgram,
  TrainingSettings,
  WorkoutSession,
} from '../types/training.types';

export function buildDefaultGymProfiles(): GymProfile[] {
  // Defaults are not edits: an existing cloud profile must win on a new device.
  const now = new Date(0).toISOString();
  return [
    {
      id: 'gym_commercial',
      name: 'Commercial Gym',
      preset: 'Commercial gym',
      equipment: ['Barbell', 'Dumbbell', 'Cable', 'Machine', 'Kettlebell', 'Bodyweight', 'Cardio'],
      barKg: 20,
      availableBarsKg: [20, 15, 10],
      platesPairs: { '25': 4, '20': 4, '15': 2, '10': 4, '5': 4, '2.5': 4, '1.25': 4 },
      dumbbellMinKg: 2,
      dumbbellMaxKg: 40,
      dumbbellStepKg: 2,
      machineStepKg: 5,
      updatedAt: now,
    },
    {
      id: 'gym_home_db',
      name: 'Home · Dumbbells',
      preset: 'Home: dumbbells',
      equipment: ['Dumbbell', 'Bodyweight'],
      barKg: 20,
      availableBarsKg: [20],
      platesPairs: { '10': 2, '5': 2, '2.5': 2, '1.25': 2 },
      dumbbellMinKg: 2,
      dumbbellMaxKg: 24,
      dumbbellStepKg: 2,
      machineStepKg: 2.5,
      updatedAt: now,
    },
    {
      id: 'gym_bodyweight',
      name: 'Bodyweight Only',
      preset: 'Bodyweight only',
      equipment: ['Bodyweight', 'Cardio'],
      barKg: 20,
      availableBarsKg: [],
      platesPairs: {},
      dumbbellMinKg: 0,
      dumbbellMaxKg: 0,
      dumbbellStepKg: 2,
      machineStepKg: 2.5,
      updatedAt: now,
    },
  ];
}

export { buildDefaultTrainingSettings };

export interface TrainingContextValue {
  isHydrated: boolean;
  syncPendingCount: number;
  sessions: WorkoutSession[];
  routines: Routine[];
  customExercises: ExerciseDefinition[];
  gymProfiles: GymProfile[];
  programs: TrainingProgram[];
  activeGym: GymProfile;
  activeProgram: ActiveProgramState | null;
  settings: TrainingSettings;
  exerciseOverrides: Record<string, ExerciseUserOverride>;
  saveSession: (session: WorkoutSession, previousDate?: string) => void;
  deleteSession: (sessionId: string) => void;
  saveRoutine: (routine: Routine) => void;
  deleteRoutine: (routineId: string, archiveOnly?: boolean) => void;
  saveCustomExercise: (exercise: ExerciseDefinition) => void;
  deleteCustomExercise: (exerciseId: string) => void;
  saveGymProfile: (gym: GymProfile) => void;
  setActiveGymId: (gymId: string) => void;
  deleteGymProfile: (gymId: string) => void;
  activateProgram: (state: ActiveProgramState | null) => void;
  skipTodayProgramDay: (dateStr: string) => void;
  advanceProgramRotation: () => void;
  updateSettings: (patch: Partial<TrainingSettings>) => void;
  setExerciseOverride: (exerciseId: string, patch: ExerciseUserOverride) => void;
}

export const TrainingContext = createContext<TrainingContextValue | null>(null);

/** Delay before a burst of local edits is uploaded. */
export const FLUSH_DEBOUNCE_MS = 1500;

const collectionWriteLocks = new Map<string, Promise<void>>();

/**
 * Serializes local AsyncStorage writes per uid so concurrent updates cannot overwrite
 * newer in-memory snapshots out of order or resurrect data after logout/erasure begins.
 */
function serializeTrainingStorageWrite(
  targetUid: string,
  shouldAbort: () => boolean,
  task: () => Promise<void>
): Promise<void> {
  const prev = collectionWriteLocks.get(targetUid) ?? Promise.resolve();
  const next = prev
    .catch(() => {})
    .then(async () => {
      if (shouldAbort()) return;
      await task();
    });
  collectionWriteLocks.set(targetUid, next);
  return next.finally(() => {
    if (collectionWriteLocks.get(targetUid) === next) {
      collectionWriteLocks.delete(targetUid);
    }
  });
}

export const TrainingProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { currentUser } = useAuth();
  const { userGoals } = useGoals();
  const { dailyLogs, isDailyLogHydrated, upsertTrainingActivity, removeTrainingActivity } =
    useDailyLog();

  const uid = currentUser && !currentUser.isGuest ? currentUser.id : 'guest';
  const firebaseUid = currentUser && !currentUser.isGuest ? currentUser.id : null;

  const [hydratedUid, setHydratedUid] = useState<string | null>(null);
  const isHydrated = hydratedUid === uid;
  const [syncPendingCount, setSyncPendingCount] = useState(0);
  const [sessions, setSessions] = useState<WorkoutSession[]>([]);
  const [routines, setRoutines] = useState<Routine[]>([]);
  const [customExercises, setCustomExercises] = useState<ExerciseDefinition[]>([]);
  const [gymProfiles, setGymProfiles] = useState<GymProfile[]>(buildDefaultGymProfiles);
  const [meta, setMeta] = useState<TrainingMetaState>(() => ({
    settings: buildDefaultTrainingSettings(userGoals?.activityLevel, userGoals?.gender),
    activeProgram: null,
    exerciseOverrides: {},
    activeGymId: 'gym_commercial',
    updatedAt: new Date(0).toISOString(),
  }));

  const stateRef = useRef({ sessions, routines, customExercises, gymProfiles, meta });
  const revisionRef = useRef(0);
  const syncInFlightRef = useRef(false);
  const syncRequestedRef = useRef(false);
  const mountedRef = useRef(true);
  const hydratedRef = useRef(false);
  const activeUidRef = useRef(uid);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pullRequestedRef = useRef(false);
  const lastPullIsoRef = useRef<string | null>(null);
  const syncRef = useRef<(pull?: boolean) => Promise<void>>(async () => {});

  useEffect(() => {
    mountedRef.current = true;
    if (firebaseUid) resumeTrainingSync(firebaseUid);
    return () => {
      mountedRef.current = false;
      if (retryTimerRef.current) {
        clearTimeout(retryTimerRef.current);
        retryTimerRef.current = null;
      }
      if (flushTimerRef.current) {
        clearTimeout(flushTimerRef.current);
        flushTimerRef.current = null;
      }
    };
  }, [firebaseUid]);

  const persistCollection = useCallback(
    (
      baseKey: (typeof TrainingScopedBases)[keyof typeof TrainingScopedBases],
      value: unknown,
      targetUid: string = uid,
      targetFirebaseUid: string | null = firebaseUid
    ) => {
      if (activeUidRef.current !== targetUid) return;
      if (targetFirebaseUid && isTrainingSyncBlocked(targetFirebaseUid)) return;
      void serializeTrainingStorageWrite(
        targetUid,
        () =>
          !mountedRef.current ||
          activeUidRef.current !== targetUid ||
          (targetFirebaseUid !== null && isTrainingSyncBlocked(targetFirebaseUid)),
        async () => {
          const finish = targetFirebaseUid ? beginTrainingSync(targetFirebaseUid) : null;
          if (targetFirebaseUid && !finish) return;
          try {
            await ScopedStorage.setItem(baseKey, value, targetUid);
          } finally {
            finish?.();
          }
        }
      );
    },
    [firebaseUid, uid]
  );

  /**
   * Uploads the queue; with `pull` (hydrate / foreground) it also reads cloud changes since the
   * last pull and merges them. Mutation-triggered syncs flush only, so typing never re-reads
   * every collection.
   */
  const syncWithCloud = useCallback(
    async (pull: boolean = true) => {
      const targetUid = uid;
      const targetFirebaseUid = firebaseUid;
      if (!targetFirebaseUid || !hydratedRef.current) return;
      if (activeUidRef.current !== targetUid || isTrainingSyncBlocked(targetFirebaseUid)) return;
      if (syncInFlightRef.current) {
        syncRequestedRef.current = true;
        if (pull) pullRequestedRef.current = true;
        return;
      }
      const finishSync = beginTrainingSync(targetFirebaseUid);
      if (!finishSync) return;
      syncInFlightRef.current = true;
      const revision = revisionRef.current;
      try {
        const cur = stateRef.current;
        await flushTrainingSyncQueue({
          user: currentUser,
          uid: targetFirebaseUid,
          ...cur,
        });
        if (
          !mountedRef.current ||
          activeUidRef.current !== targetUid ||
          isTrainingSyncBlocked(targetFirebaseUid)
        ) {
          return;
        }
        if (!pull) {
          const pending = await ScopedStorage.getItem<unknown[]>(
            TrainingScopedBases.syncQueue,
            targetUid,
            []
          );
          if (mountedRef.current && activeUidRef.current === targetUid) {
            setSyncPendingCount(Array.isArray(pending) ? pending.length : 0);
          }
          return;
        }
        const merged = await pullAndMergeTrainingCloud({
          user: currentUser,
          uid: targetFirebaseUid,
          ...cur,
          pullSinceIso: lastPullIsoRef.current,
        });
        if (
          !mountedRef.current ||
          activeUidRef.current !== targetUid ||
          isTrainingSyncBlocked(targetFirebaseUid)
        ) {
          return;
        }
        if (revision !== revisionRef.current) {
          syncRequestedRef.current = true;
          pullRequestedRef.current = true;
          return;
        }
        lastPullIsoRef.current = merged.pulledAt || null;
        const nextGyms = merged.gymProfiles.length > 0 ? merged.gymProfiles : cur.gymProfiles;
        stateRef.current = {
          sessions: merged.sessions,
          routines: merged.routines,
          customExercises: merged.customExercises,
          gymProfiles: nextGyms,
          meta: merged.meta,
        };
        setSessions(merged.sessions);
        setRoutines(merged.routines);
        setCustomExercises(merged.customExercises);
        if (merged.gymProfiles.length > 0) setGymProfiles(merged.gymProfiles);
        setMeta(merged.meta);
        await serializeTrainingStorageWrite(
          targetUid,
          () =>
            !mountedRef.current ||
            activeUidRef.current !== targetUid ||
            isTrainingSyncBlocked(targetFirebaseUid),
          async () => {
            await Promise.all([
              ScopedStorage.setItem(TrainingScopedBases.sessions, merged.sessions, targetUid),
              ScopedStorage.setItem(TrainingScopedBases.routines, merged.routines, targetUid),
              ScopedStorage.setItem(
                TrainingScopedBases.customExercises,
                merged.customExercises,
                targetUid
              ),
              merged.gymProfiles.length > 0
                ? ScopedStorage.setItem(
                    TrainingScopedBases.gymProfiles,
                    merged.gymProfiles,
                    targetUid
                  )
                : Promise.resolve(),
              ScopedStorage.setItem(TrainingScopedBases.meta, merged.meta, targetUid),
            ]);
          }
        );
        if (
          !mountedRef.current ||
          activeUidRef.current !== targetUid ||
          isTrainingSyncBlocked(targetFirebaseUid)
        ) {
          return;
        }
        const q = await ScopedStorage.getItem<unknown[]>(
          TrainingScopedBases.syncQueue,
          targetUid,
          []
        );
        if (mountedRef.current && activeUidRef.current === targetUid) {
          setSyncPendingCount(Array.isArray(q) ? q.length : 0);
        }
      } catch {
        // Offline-first: sync errors never block local usage; reconcile queue badge cleanly.
        try {
          const q = await ScopedStorage.getItem<unknown[]>(
            TrainingScopedBases.syncQueue,
            targetUid,
            []
          );
          if (mountedRef.current && activeUidRef.current === targetUid) {
            setSyncPendingCount(Array.isArray(q) ? q.length : 0);
          }
        } catch {
          // Ignore storage read fallback failure
        }
      } finally {
        finishSync();
        syncInFlightRef.current = false;
        if (
          mountedRef.current &&
          syncRequestedRef.current &&
          activeUidRef.current === targetUid &&
          !isTrainingSyncBlocked(targetFirebaseUid)
        ) {
          syncRequestedRef.current = false;
          const pullAgain = pullRequestedRef.current;
          pullRequestedRef.current = false;
          if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
          retryTimerRef.current = setTimeout(() => {
            retryTimerRef.current = null;
            void syncRef.current(pullAgain);
          }, 0);
        } else {
          syncRequestedRef.current = false;
          pullRequestedRef.current = false;
        }
      }
    },
    [currentUser, firebaseUid, uid]
  );

  syncRef.current = syncWithCloud;

  useEffect(() => {
    let active = true;
    const targetUid = uid;
    const targetFirebaseUid = firebaseUid;
    activeUidRef.current = targetUid;
    hydratedRef.current = false;
    syncRequestedRef.current = false;
    pullRequestedRef.current = false;
    lastPullIsoRef.current = null;
    if (flushTimerRef.current) {
      clearTimeout(flushTimerRef.current);
      flushTimerRef.current = null;
    }
    if (retryTimerRef.current) {
      clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
    const emptyGyms = buildDefaultGymProfiles();
    const emptyMeta: TrainingMetaState = {
      settings: buildDefaultTrainingSettings(userGoals?.activityLevel, userGoals?.gender),
      activeProgram: null,
      exerciseOverrides: {},
      activeGymId: emptyGyms[0].id,
      updatedAt: new Date(0).toISOString(),
    };
    stateRef.current = {
      sessions: [],
      routines: [],
      customExercises: [],
      gymProfiles: emptyGyms,
      meta: emptyMeta,
    };

    Promise.all([
      ScopedStorage.getItem<WorkoutSession[]>(TrainingScopedBases.sessions, targetUid, []),
      ScopedStorage.getItem<Routine[]>(TrainingScopedBases.routines, targetUid, []),
      ScopedStorage.getItem<ExerciseDefinition[]>(
        TrainingScopedBases.customExercises,
        targetUid,
        []
      ),
      ScopedStorage.getItem<GymProfile[]>(TrainingScopedBases.gymProfiles, targetUid, []),
      ScopedStorage.getItem<TrainingMetaState | null>(TrainingScopedBases.meta, targetUid, null),
      ScopedStorage.getItem<unknown[]>(TrainingScopedBases.syncQueue, targetUid, []),
    ])
      .then(([locSess, locRout, locCex, locGyms, locMeta, locQueue]) => {
        if (!active || activeUidRef.current !== targetUid) return;
        const initGyms =
          Array.isArray(locGyms) && locGyms.length > 0 ? locGyms : buildDefaultGymProfiles();
        const defaultSettings = buildDefaultTrainingSettings(
          userGoals?.activityLevel,
          userGoals?.gender
        );
        const initMeta: TrainingMetaState = locMeta
          ? {
              ...locMeta,
              settings: { ...defaultSettings, ...locMeta.settings },
              exerciseOverrides: locMeta.exerciseOverrides || {},
            }
          : {
              settings: defaultSettings,
              activeProgram: null,
              exerciseOverrides: {},
              activeGymId: initGyms[0].id,
              updatedAt: new Date(0).toISOString(),
            };
        const initSessions = Array.isArray(locSess) ? locSess : [];
        const initRoutines = Array.isArray(locRout) ? locRout : [];
        const initCex = Array.isArray(locCex) ? locCex : [];
        stateRef.current = {
          sessions: initSessions,
          routines: initRoutines,
          customExercises: initCex,
          gymProfiles: initGyms,
          meta: initMeta,
        };
        setSessions(initSessions);
        setRoutines(initRoutines);
        setCustomExercises(initCex);
        setGymProfiles(initGyms);
        setMeta(initMeta);
        setSyncPendingCount(Array.isArray(locQueue) ? locQueue.length : 0);
        hydratedRef.current = true;
        setHydratedUid(targetUid);
        if (targetFirebaseUid && !isTrainingSyncBlocked(targetFirebaseUid)) {
          void syncWithCloud();
        }
      })
      .catch(() => {
        if (active && activeUidRef.current === targetUid) setHydratedUid(targetUid);
      });
    return () => {
      active = false;
    };
  }, [uid]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const sub = AppState.addEventListener('change', next => {
      if (next === 'active') void syncWithCloud(true);
    });
    return () => sub.remove();
  }, [syncWithCloud]);

  const activeGym = useMemo(() => {
    const liveGyms = gymProfiles.filter(g => !g.deleted);
    return (
      liveGyms.find(g => g.id === meta.activeGymId) ?? liveGyms[0] ?? buildDefaultGymProfiles()[0]
    );
  }, [gymProfiles, meta.activeGymId]);

  const queueAndSync = useCallback(
    (
      entity: Parameters<typeof enqueueSyncOp>[1]['entity'],
      id: string,
      op: 'upsert' | 'delete',
      updatedAt: string
    ) => {
      revisionRef.current++;
      const targetUid = uid;
      const targetFirebaseUid = firebaseUid;
      if (
        !isSyncableUid(targetUid) ||
        !targetFirebaseUid ||
        isTrainingSyncBlocked(targetFirebaseUid)
      ) {
        return;
      }
      void enqueueSyncOp(targetUid, { entity, id, op, updatedAt }).then(queueLen => {
        if (
          !mountedRef.current ||
          activeUidRef.current !== targetUid ||
          isTrainingSyncBlocked(targetFirebaseUid)
        ) {
          return;
        }
        setSyncPendingCount(queueLen);
        // Coalesce bursts (e.g. note typing): one flush ~1.5 s after the last change. The queue
        // already holds one op per document id.
        if (flushTimerRef.current) clearTimeout(flushTimerRef.current);
        flushTimerRef.current = setTimeout(() => {
          flushTimerRef.current = null;
          if (mountedRef.current && activeUidRef.current === targetUid) {
            void syncRef.current(false);
          }
        }, FLUSH_DEBOUNCE_MS);
      });
    },
    [firebaseUid, uid]
  );

  const saveSession = useCallback(
    (session: WorkoutSession, previousDate?: string) => {
      const updated = { ...session, updatedAt: new Date().toISOString(), deleted: false };
      const next = [updated, ...stateRef.current.sessions.filter(s => s.id !== updated.id)];
      stateRef.current = { ...stateRef.current, sessions: next };
      setSessions(next);
      persistCollection(TrainingScopedBases.sessions, next);
      const addBack = stateRef.current.meta.settings.addWorkoutKcalToBudget;
      upsertTrainingActivity({
        sessionId: updated.id,
        date: updated.date,
        previousDate,
        name: updated.name,
        durationMinutes: Math.max(1, Math.round(updated.durationSec / 60)),
        caloriesBurned: addBack ? Math.max(0, Math.round(updated.countedKcal)) : 0,
        loggedAt: updated.startedAt,
      });
      queueAndSync('workoutSessions', updated.id, 'upsert', updated.updatedAt);
    },
    [persistCollection, queueAndSync, upsertTrainingActivity]
  );

  const deleteSession = useCallback(
    (sessionId: string) => {
      const now = new Date().toISOString();
      const target = stateRef.current.sessions.find(s => s.id === sessionId);
      const next = stateRef.current.sessions.map(s =>
        s.id === sessionId ? { ...s, deleted: true, updatedAt: now } : s
      );
      stateRef.current = { ...stateRef.current, sessions: next };
      setSessions(next);
      persistCollection(TrainingScopedBases.sessions, next);
      if (target) {
        removeTrainingActivity(sessionId, target.date);
      }
      queueAndSync('workoutSessions', sessionId, 'delete', now);
    },
    [persistCollection, queueAndSync, removeTrainingActivity]
  );

  const saveRoutine = useCallback(
    (routine: Routine) => {
      const updated: Routine = { ...routine, updatedAt: new Date().toISOString(), deleted: false };
      const next = [updated, ...stateRef.current.routines.filter(r => r.id !== updated.id)];
      stateRef.current = { ...stateRef.current, routines: next };
      setRoutines(next);
      persistCollection(TrainingScopedBases.routines, next);
      queueAndSync('routines', updated.id, 'upsert', updated.updatedAt);
    },
    [persistCollection, queueAndSync]
  );

  const deleteRoutine = useCallback(
    (routineId: string, archiveOnly: boolean = false) => {
      const now = new Date().toISOString();
      const next = stateRef.current.routines.map(r =>
        r.id === routineId
          ? archiveOnly
            ? { ...r, archived: true, updatedAt: now }
            : { ...r, deleted: true, updatedAt: now }
          : r
      );
      stateRef.current = { ...stateRef.current, routines: next };
      setRoutines(next);
      persistCollection(TrainingScopedBases.routines, next);
      queueAndSync('routines', routineId, archiveOnly ? 'upsert' : 'delete', now);
    },
    [persistCollection, queueAndSync]
  );

  const saveCustomExercise = useCallback(
    (exercise: ExerciseDefinition) => {
      const updated: ExerciseDefinition = {
        ...exercise,
        isCustom: true,
        updatedAt: new Date().toISOString(),
        deleted: false,
      };
      const next = [updated, ...stateRef.current.customExercises.filter(e => e.id !== updated.id)];
      stateRef.current = { ...stateRef.current, customExercises: next };
      setCustomExercises(next);
      persistCollection(TrainingScopedBases.customExercises, next);
      queueAndSync('customExercises', updated.id, 'upsert', updated.updatedAt!);
    },
    [persistCollection, queueAndSync]
  );

  const deleteCustomExercise = useCallback(
    (exerciseId: string) => {
      const now = new Date().toISOString();
      const next = stateRef.current.customExercises.map(e =>
        e.id === exerciseId ? { ...e, deleted: true, updatedAt: now } : e
      );
      stateRef.current = { ...stateRef.current, customExercises: next };
      setCustomExercises(next);
      persistCollection(TrainingScopedBases.customExercises, next);
      queueAndSync('customExercises', exerciseId, 'delete', now);
    },
    [persistCollection, queueAndSync]
  );

  const persistMeta = useCallback(
    (updater: (prev: TrainingMetaState) => TrainingMetaState) => {
      const now = new Date().toISOString();
      const prev = stateRef.current.meta;
      const next = { ...updater(prev), updatedAt: now };
      stateRef.current = { ...stateRef.current, meta: next };
      setMeta(next);
      persistCollection(TrainingScopedBases.meta, next);
      queueAndSync('trainingMeta', 'state', 'upsert', now);
    },
    [persistCollection, queueAndSync]
  );

  const saveGymProfile = useCallback(
    (gym: GymProfile) => {
      const updated = { ...gym, updatedAt: new Date().toISOString(), deleted: false };
      const next = [updated, ...stateRef.current.gymProfiles.filter(g => g.id !== updated.id)];
      stateRef.current = { ...stateRef.current, gymProfiles: next };
      setGymProfiles(next);
      persistCollection(TrainingScopedBases.gymProfiles, next);
      queueAndSync('gymProfiles', updated.id, 'upsert', updated.updatedAt);
    },
    [persistCollection, queueAndSync]
  );

  const setActiveGymId = useCallback(
    (gymId: string) => {
      persistMeta(prev => ({ ...prev, activeGymId: gymId }));
    },
    [persistMeta]
  );

  const deleteGymProfile = useCallback(
    (gymId: string) => {
      const liveCount = stateRef.current.gymProfiles.filter(g => !g.deleted).length;
      if (liveCount <= 1) return; // Always keep at least one gym profile
      const now = new Date().toISOString();
      const next = stateRef.current.gymProfiles.map(g =>
        g.id === gymId ? { ...g, deleted: true, updatedAt: now } : g
      );
      stateRef.current = { ...stateRef.current, gymProfiles: next };
      setGymProfiles(next);
      persistCollection(TrainingScopedBases.gymProfiles, next);
      if (stateRef.current.meta.activeGymId === gymId) {
        const remaining = next.find(g => !g.deleted && g.id !== gymId);
        if (remaining) setActiveGymId(remaining.id);
      }
      queueAndSync('gymProfiles', gymId, 'delete', now);
    },
    [persistCollection, queueAndSync, setActiveGymId]
  );

  const activateProgram = useCallback(
    (nextProg: ActiveProgramState | null) => {
      persistMeta(prev => ({ ...prev, activeProgram: nextProg }));
    },
    [persistMeta]
  );

  const skipTodayProgramDay = useCallback(
    (dateStr: string) => {
      if (!stateRef.current.meta.activeProgram) return;
      persistMeta(prev => {
        if (!prev.activeProgram) return prev;
        return {
          ...prev,
          activeProgram: { ...prev.activeProgram, skippedDate: dateStr },
        };
      });
    },
    [persistMeta]
  );

  const advanceProgramRotation = useCallback(() => {
    if (!stateRef.current.meta.activeProgram) return;
    persistMeta(prev => {
      if (!prev.activeProgram) return prev;
      return {
        ...prev,
        activeProgram: {
          ...prev.activeProgram,
          rotationIndex: (prev.activeProgram.rotationIndex || 0) + 1,
        },
      };
    });
  }, [persistMeta]);

  const updateSettings = useCallback(
    (patch: Partial<TrainingSettings>) => {
      const prevAdd = stateRef.current.meta.settings.addWorkoutKcalToBudget;
      persistMeta(prev => ({
        ...prev,
        settings: { ...prev.settings, ...patch },
      }));
      if (patch.addWorkoutKcalToBudget !== undefined && patch.addWorkoutKcalToBudget !== prevAdd) {
        const addBack = patch.addWorkoutKcalToBudget;
        // D-A4: applies from today onward; past days keep what they counted.
        const today = toDateString();
        for (const sess of stateRef.current.sessions) {
          if (sess.deleted || sess.date < today) continue;
          upsertTrainingActivity({
            sessionId: sess.id,
            date: sess.date,
            name: sess.name,
            durationMinutes: Math.max(1, Math.round(sess.durationSec / 60)),
            caloriesBurned: addBack ? Math.max(0, Math.round(sess.countedKcal)) : 0,
            loggedAt: sess.startedAt,
          });
        }
      }
    },
    [persistMeta, upsertTrainingActivity]
  );

  const setExerciseOverride = useCallback(
    (exerciseId: string, patch: ExerciseUserOverride) => {
      persistMeta(prev => ({
        ...prev,
        exerciseOverrides: {
          ...prev.exerciseOverrides,
          [exerciseId]: { ...prev.exerciseOverrides[exerciseId], ...patch },
        },
      }));
    },
    [persistMeta]
  );

  const visibleSessions = useMemo(
    () => (isHydrated ? sessions.filter(s => !s.deleted) : []),
    [isHydrated, sessions]
  );
  useEffect(() => {
    if (!isHydrated || !isDailyLogHydrated) return;
    if (firebaseUid && isTrainingSyncBlocked(firebaseUid)) return;
    const changes = reconcileTrainingActivities(
      sessions,
      dailyLogs,
      meta.settings.addWorkoutKcalToBudget
    );
    for (const item of changes.removes) removeTrainingActivity(item.sessionId, item.date);
    const upserts = applyAddBackCutoff(changes.upserts, dailyLogs, toDateString());
    for (const item of upserts) upsertTrainingActivity(item);
  }, [
    firebaseUid,
    isHydrated,
    isDailyLogHydrated,
    sessions,
    dailyLogs,
    meta.settings.addWorkoutKcalToBudget,
    removeTrainingActivity,
    upsertTrainingActivity,
  ]);
  const visibleRoutines = useMemo(
    () => (isHydrated ? routines.filter(r => !r.deleted) : []),
    [isHydrated, routines]
  );
  const visibleCustomExercises = useMemo(
    () => (isHydrated ? customExercises.filter(e => !e.deleted) : []),
    [customExercises, isHydrated]
  );
  useEffect(() => {
    if (isHydrated) registerRiaCatalogue(visibleCustomExercises);
  }, [isHydrated, visibleCustomExercises]);
  const visibleGyms = useMemo(
    () => (isHydrated ? gymProfiles.filter(g => !g.deleted) : []),
    [gymProfiles, isHydrated]
  );

  const value = useMemo<TrainingContextValue>(
    () => ({
      isHydrated,
      syncPendingCount,
      sessions: visibleSessions,
      routines: visibleRoutines,
      customExercises: visibleCustomExercises,
      gymProfiles: visibleGyms,
      programs: PROGRAM_TEMPLATES,
      activeGym,
      activeProgram: meta.activeProgram,
      settings: meta.settings,
      exerciseOverrides: meta.exerciseOverrides,
      saveSession,
      deleteSession,
      saveRoutine,
      deleteRoutine,
      saveCustomExercise,
      deleteCustomExercise,
      saveGymProfile,
      setActiveGymId,
      deleteGymProfile,
      activateProgram,
      skipTodayProgramDay,
      advanceProgramRotation,
      updateSettings,
      setExerciseOverride,
    }),
    [
      isHydrated,
      syncPendingCount,
      visibleSessions,
      visibleRoutines,
      visibleCustomExercises,
      visibleGyms,
      activeGym,
      meta,
      saveSession,
      deleteSession,
      saveRoutine,
      deleteRoutine,
      saveCustomExercise,
      deleteCustomExercise,
      saveGymProfile,
      setActiveGymId,
      deleteGymProfile,
      activateProgram,
      skipTodayProgramDay,
      advanceProgramRotation,
      updateSettings,
      setExerciseOverride,
    ]
  );

  return <TrainingContext.Provider value={value}>{children}</TrainingContext.Provider>;
};
