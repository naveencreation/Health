import React, { createContext, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth, useDailyLog, useGoals } from '@/context';
import { TrainingScopedBases, trainingKeyForUser } from '@/services/training/trainingKeys';
import { beginTrainingSync, isTrainingSyncBlocked } from '@/services/training/syncBarrier';
import { RestNotificationService } from '@/services/training/restNotifications';
import {
  calculateSessionVolumeKg,
  estimateWorkoutCalories,
  resolveDefaultRestSec,
  sessionDurationSec,
} from '@/services/domain/trainingMath';
import { BIOMETRIC_DEFAULTS } from '@/constants/biometricDefaults';
import { toDateString } from '@/utils/dateUtils';
import { displayToKg, WeightUnit } from '@/utils/units';
import { haptics } from '@/utils/haptics';
import { getCatalogExerciseById, getExerciseCatalog } from '../data/exerciseCatalog';
import { detectSessionPrs, PrHit } from '../services/prDetector';
import { ProgressionSuggestion, suggestNextTarget } from '../services/progressionEngine';
import {
  getLastRoutineVolumeKg,
  getPreviousPerformanceForExercise,
  nextSupersetGroupLetter,
  shouldTriggerAutoRest,
} from '../services/supersetHelpers';
import { clampBackdatedStartMs, DEFAULT_BACKDATED_DURATION_SEC } from '../services/backdate';
import { shouldAdvanceRotation } from '../services/schedule';
import { useTraining } from '../hooks/useTraining';
import {
  ExerciseDefinition,
  LiveWorkoutDraft,
  Routine,
  SessionExercise,
  SessionFeeling,
  SetKind,
  TrainingProgramDay,
  WorkoutProposalPayload,
  WorkoutSession,
  WorkoutSet,
} from '../types/training.types';

const RECOVERY_THRESHOLD_MS = 6 * 60 * 60 * 1000;

export interface CompletedWorkoutSummary {
  session: WorkoutSession;
  prs: PrHit[];
  countedKcalAddedToBudget: boolean;
}

/** Result of any start call. A live draft is never replaced silently. */
export type StartResult = { status: 'started' } | { status: 'conflict'; current: LiveWorkoutDraft };

/** Result of finishing the live workout. Only `saved` persists anything. */
export type FinishResult =
  | { status: 'saved'; session: WorkoutSession }
  | { status: 'empty' }
  | { status: 'busy' }
  | { status: 'none' };

export interface FinishOptions {
  feeling?: SessionFeeling;
  sessionNote?: string;
  /** End the session at the last completed set instead of now. */
  endAtLastSet?: boolean;
}

/** A start request parked while the user decides what to do with the current draft. */
export type StartRequest =
  | { kind: 'empty'; name?: string; initialExercises?: ExerciseDefinition[] }
  | { kind: 'routine'; routine: Routine }
  | { kind: 'todayPlan'; day: TrainingProgramDay }
  | { kind: 'proposal'; proposal: WorkoutProposalPayload }
  | { kind: 'backdated'; dateStr: string; timeStr: string; routine?: Routine | null };

/** `onStarted` runs once the workout really starts, also after the conflict sheet resolves. */
export type StartOptions = StartRequest & { onStarted?: () => void };

/** The rules cap a workout at 40 exercises; the UI stops there with a calm message. */
export const MAX_SESSION_EXERCISES = 40;

export interface TrainingSessionContextValue {
  draft: LiveWorkoutDraft | null;
  /** True once the persisted draft for the current account has been read from storage. */
  draftHydrated: boolean;
  pendingStart: StartOptions | null;
  setPendingStart: (opts: StartOptions | null) => void;
  isExpanded: boolean;
  needsRecoveryPrompt: boolean;
  completedSummary: CompletedWorkoutSummary | null;
  previousRoutineVolumeKg: number | null;
  suggestedTargets: Record<string, ProgressionSuggestion>;
  startEmptyWorkout: (name?: string, initialExercises?: ExerciseDefinition[]) => StartResult;
  startBackdatedWorkout: (
    dateStr: string,
    timeStr: string,
    routine?: Routine | null
  ) => StartResult;
  startFromRoutine: (routine: Routine) => StartResult;
  startFromTodayPlan: (day: TrainingProgramDay) => StartResult;
  startFromProposal: (proposal: WorkoutProposalPayload) => StartResult;
  expand: () => void;
  minimize: () => void;
  clearCompletedSummary: () => void;
  togglePause: () => void;
  dismissRecoveryPrompt: () => void;
  finishAtLastCompletedSet: () => Promise<WorkoutSession | null>;
  discardWorkout: () => Promise<void>;
  setActiveExerciseIndex: (index: number) => void;
  /** Returns false when the workout already has the maximum number of exercises. */
  addExercise: (def: ExerciseDefinition) => boolean;
  removeExercise: (uid: string) => void;
  reorderExercise: (fromIndex: number, toIndex: number) => void;
  swapExercise: (uid: string, replacement: ExerciseDefinition) => void;
  updateExerciseNote: (uid: string, note: string) => void;
  updateSessionNote: (note: string) => void;
  setExerciseRestSec: (uid: string, sec: number, persistAsOverride?: boolean) => void;
  toggleSupersetWithNext: (exerciseIndex: number) => void;
  addSet: (uid: string, kind?: SetKind) => void;
  insertWarmupSets: (uid: string, warmups: { weightKg: number; reps: number }[]) => void;
  duplicateSet: (uid: string, setId: string) => void;
  deleteSet: (uid: string, setId: string) => { set: WorkoutSet; index: number } | null;
  restoreDeletedSet: (uid: string, set: WorkoutSet, index: number) => void;
  updateSet: (uid: string, setId: string, patch: Partial<WorkoutSet>) => void;
  toggleSetDone: (uid: string, setId: string) => void;
  copyPreviousSet: (uid: string, setId: string) => void;
  copyAllPreviousSets: (uid: string) => void;
  applyProgressionTarget: (uid: string, targetWeightKg: number, targetReps: number) => void;
  startRest: (durationSec: number, exerciseName: string, setLabel?: string) => void;
  adjustRest: (deltaSec: number) => void;
  skipRest: () => void;
  onRestExpired: () => void;
  /** Idempotent finish. Never saves a session with no completed sets (`empty`). */
  finish: (opts?: FinishOptions) => Promise<FinishResult>;
  /** Compatibility wrapper over `finish`: the saved session, or null when nothing was saved. */
  finishWorkout: (feeling?: SessionFeeling, sessionNote?: string) => Promise<WorkoutSession | null>;
  getElapsedSec: (nowMs?: number) => number;
}

export const TrainingSessionContext = createContext<TrainingSessionContextValue | undefined>(
  undefined
);

function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

function defaultSetForType(
  def: ExerciseDefinition,
  kind: SetKind = 'N',
  prev?: { weightKg?: number | null; reps?: number | null; durationSec?: number | null }
): WorkoutSet {
  const base: WorkoutSet = {
    id: makeId('set'),
    kind,
    done: false,
    prevWeightKg: prev?.weightKg ?? null,
    prevReps: prev?.reps ?? null,
    prevDurationSec: prev?.durationSec ?? null,
  };
  if (def.exerciseType === 'duration') {
    base.durationSec = prev?.durationSec ?? 45;
  } else if (def.exerciseType === 'distance_duration') {
    base.durationSec = prev?.durationSec ?? 600;
    base.distanceKm = 1;
  }
  return base;
}

const VALUE_KEYS = ['weightKg', 'reps', 'durationSec', 'distanceKm'] as const;
/** True when a patch carries a number the user entered (not a tick or a rest/kind change). */
function touchesValue(patch: Partial<WorkoutSet>): boolean {
  return VALUE_KEYS.some(k => patch[k] !== undefined);
}

function stripDraftFlags(set: WorkoutSet): WorkoutSet {
  const out = { ...set };
  delete out.edited;
  return out;
}

function buildSessionExercise(
  def: ExerciseDefinition,
  sessions: WorkoutSession[],
  defaultRestCompoundSec: number,
  defaultRestIsolationSec: number,
  overrideRestSec?: number,
  routineSetCount?: number,
  routineRestSec?: number,
  routineSupersetGroup?: string | null,
  repMin?: number,
  repMax?: number,
  routineNotes?: string
): SessionExercise {
  const prevSets = getPreviousPerformanceForExercise(def.id, sessions);
  const restSec = resolveDefaultRestSec({
    routineExerciseRestSec: routineRestSec,
    exerciseUserOverrideSec: overrideRestSec,
    catalogDefaultRestSec: def.defaultRestSec,
    isCompound: def.isCompound,
    defaultRestCompoundSec,
    defaultRestIsolationSec,
  });
  const count = Math.max(1, routineSetCount ?? Math.max(3, prevSets.length || 3));
  const sets: WorkoutSet[] = [];
  for (let i = 0; i < count; i++) {
    sets.push(defaultSetForType(def, 'N', prevSets[i]));
  }
  return {
    uid: makeId('ex'),
    exerciseId: def.id,
    name: def.name,
    primaryMuscle: def.primaryMuscle,
    exerciseType: def.exerciseType,
    restSec,
    repMin,
    repMax,
    supersetGroup: routineSupersetGroup ?? null,
    notes: routineNotes?.trim() ? routineNotes.trim() : undefined,
    sets,
  };
}

function parseBackdatedStartMs(dateStr: string, timeStr: string): number {
  const safeTime = /^\d{2}:\d{2}$/.test(timeStr) ? timeStr : '17:00';
  const parsed = Date.parse(`${dateStr}T${safeTime}:00`);
  const startMs = Number.isFinite(parsed) ? parsed : Date.now();
  return clampBackdatedStartMs(startMs, DEFAULT_BACKDATED_DURATION_SEC);
}

export const TrainingSessionProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { currentUser } = useAuth();
  const { userGoals } = useGoals();
  const { dailyLogs } = useDailyLog();
  const {
    sessions,
    routines,
    customExercises,
    programs,
    activeProgram,
    settings,
    exerciseOverrides,
    saveSession,
    advanceProgramRotation,
    setExerciseOverride,
  } = useTraining();

  const activeProgramMode = useMemo<'double' | 'linear'>(
    () =>
      (programs ?? []).find(p => p.id === activeProgram?.programId)?.progressionMode ?? 'double',
    [activeProgram?.programId, programs]
  );

  const uid = currentUser && !currentUser.isGuest ? currentUser.id : 'guest';
  const draftStorageKey = trainingKeyForUser(TrainingScopedBases.liveDraft, uid);

  const [draft, setDraft] = useState<LiveWorkoutDraft | null>(null);
  const [hydratedDraftKey, setHydratedDraftKey] = useState<string | null>(null);
  const draftHydrated = hydratedDraftKey === draftStorageKey;
  const [pendingStart, setPendingStart] = useState<StartOptions | null>(null);
  const [isExpanded, setIsExpanded] = useState(false);
  const [completedSummary, setCompletedSummary] = useState<CompletedWorkoutSummary | null>(null);
  const [recoveryClockMs, setRecoveryClockMs] = useState(() => Date.now());

  const draftRef = useRef<LiveWorkoutDraft | null>(draft);
  const persistQueueRef = useRef<Promise<void>>(Promise.resolve());
  const activeUidRef = useRef(uid);
  const isExpandedRef = useRef(false);
  const finishingRef = useRef(false);

  useEffect(() => {
    isExpandedRef.current = isExpanded;
  }, [isExpanded]);

  useEffect(() => {
    draftRef.current = draft;
  }, [draft]);

  useEffect(() => {
    activeUidRef.current = uid;
  }, [uid]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') setRecoveryClockMs(Date.now());
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    let cancelled = false;
    // The previous user's draft is being discarded: its "Rest done" must not fire for the next user
    if (draftRef.current?.id) void RestNotificationService.cancelRestEnd(draftRef.current.id);
    draftRef.current = null;
    setDraft(null);
    setIsExpanded(false);
    setCompletedSummary(null);
    setPendingStart(null);
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(draftStorageKey);
        if (cancelled) return;
        const parsed = raw ? (JSON.parse(raw) as LiveWorkoutDraft) : null;
        const hydratedDraft = parsed && typeof parsed.id === 'string' ? parsed : null;
        draftRef.current = hydratedDraft;
        setDraft(hydratedDraft);
      } catch {
        if (!cancelled) {
          draftRef.current = null;
          setDraft(null);
        }
      } finally {
        if (!cancelled) {
          setIsExpanded(false);
          setCompletedSummary(null);
          setRecoveryClockMs(Date.now());
          setHydratedDraftKey(draftStorageKey);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [draftStorageKey, uid]);

  // A parked start request is meaningless once there is no draft to conflict with
  useEffect(() => {
    if (!draft && pendingStart) setPendingStart(null);
  }, [draft, pendingStart]);

  const persistDraftNow = useCallback((nextDraft: LiveWorkoutDraft | null) => {
    const targetUid = activeUidRef.current;
    if (isTrainingSyncBlocked(targetUid)) return;
    const targetKey = trainingKeyForUser(TrainingScopedBases.liveDraft, targetUid);
    persistQueueRef.current = persistQueueRef.current
      .then(async () => {
        if (isTrainingSyncBlocked(targetUid)) return;
        const release = beginTrainingSync(targetUid);
        if (!release) return;
        try {
          if (isTrainingSyncBlocked(targetUid)) return;
          if (nextDraft) {
            await AsyncStorage.setItem(targetKey, JSON.stringify(nextDraft));
          } else {
            await AsyncStorage.removeItem(targetKey);
          }
        } finally {
          release();
        }
      })
      .catch(() => {});
  }, []);

  const commitDraft = useCallback(
    (updater: (prev: LiveWorkoutDraft | null) => LiveWorkoutDraft | null) => {
      const next = updater(draftRef.current);
      draftRef.current = next;
      setDraft(next);
      persistDraftNow(next);
    },
    [persistDraftNow]
  );

  const allExercises = useMemo(
    () => [...getExerciseCatalog(), ...customExercises.filter(c => !c.deleted)],
    [customExercises]
  );

  const bwFactorByExerciseId = useMemo(() => {
    const map: Record<string, number> = {};
    for (const ex of allExercises) {
      if (ex.bwFactor != null) map[ex.id] = ex.bwFactor;
    }
    return map;
  }, [allExercises]);

  const metByExerciseId = useMemo(() => {
    const map: Record<string, number> = {};
    for (const ex of allExercises) {
      map[ex.id] = ex.met;
    }
    return map;
  }, [allExercises]);

  const getElapsedSec = useCallback((nowMs: number = Date.now()): number => {
    const d = draftRef.current;
    if (!d) return 0;
    if (d.paused || d.runningSinceMs == null) return Math.max(0, Math.floor(d.elapsedBeforeSec));
    return Math.max(
      0,
      Math.floor(d.elapsedBeforeSec + Math.max(0, (nowMs - d.runningSinceMs) / 1000))
    );
  }, []);

  const startDraft = useCallback(
    (next: LiveWorkoutDraft): StartResult => {
      const existing = draftRef.current;
      // Never overwrite a live draft (and orphan its rest notification): the caller decides
      if (existing) return { status: 'conflict', current: existing };
      void haptics.impactLight();
      setCompletedSummary(null);
      commitDraft(() => next);
      setIsExpanded(true);
      return { status: 'started' };
    },
    [commitDraft]
  );

  const startEmptyWorkout = useCallback(
    (name?: string, initialExercises?: ExerciseDefinition[]) => {
      const now = Date.now();
      const initial = (initialExercises ?? [])
        .slice(0, MAX_SESSION_EXERCISES)
        .map(def =>
          buildSessionExercise(
            def,
            sessions,
            settings.defaultRestCompoundSec,
            settings.defaultRestIsolationSec,
            exerciseOverrides[def.id]?.restSec
          )
        );
      return startDraft({
        id: makeId('ses'),
        name: name?.trim() || 'Freestyle Workout',
        routineId: null,
        startedAtMs: now,
        runningSinceMs: now,
        elapsedBeforeSec: 0,
        paused: false,
        backdated: false,
        activeExerciseIndex: 0,
        exercises: initial,
        restEndsAtMs: null,
        restDurationSec: settings.defaultRestCompoundSec,
        restDoneAtMs: null,
        lastDoneAtMs: null,
        recoveryPromptDismissed: false,
        updatedAtMs: now,
      });
    },
    [
      exerciseOverrides,
      sessions,
      settings.defaultRestCompoundSec,
      settings.defaultRestIsolationSec,
      startDraft,
    ]
  );

  const buildExercisesFromRoutine = useCallback(
    (routine: Routine): SessionExercise[] => {
      const list: SessionExercise[] = [];
      for (const rex of routine.exercises) {
        const def = getCatalogExerciseById(rex.exerciseId, customExercises);
        if (!def) continue;
        const built = buildSessionExercise(
          def,
          sessions,
          settings.defaultRestCompoundSec,
          settings.defaultRestIsolationSec,
          exerciseOverrides[def.id]?.restSec,
          rex.sets,
          rex.restSec,
          rex.supersetGroup,
          rex.repMin,
          rex.repMax,
          rex.notes
        );
        // Apply targetWeightKg preset if no previous weight exists
        if (rex.targetWeightKg != null && rex.targetWeightKg > 0) {
          built.sets = built.sets.map(s => ({
            ...s,
            weightKg: s.weightKg ?? s.prevWeightKg ?? rex.targetWeightKg,
          }));
        }
        list.push(built);
      }
      return list;
    },
    [
      customExercises,
      exerciseOverrides,
      sessions,
      settings.defaultRestCompoundSec,
      settings.defaultRestIsolationSec,
    ]
  );

  const startFromRoutine = useCallback(
    (routine: Routine) => {
      const now = Date.now();
      const exercises = buildExercisesFromRoutine(routine);
      return startDraft({
        id: makeId('ses'),
        name: routine.name,
        routineId: routine.id,
        startedAtMs: now,
        runningSinceMs: now,
        elapsedBeforeSec: 0,
        paused: false,
        backdated: false,
        activeExerciseIndex: 0,
        exercises,
        restEndsAtMs: null,
        restDurationSec: settings.defaultRestCompoundSec,
        restDoneAtMs: null,
        lastDoneAtMs: null,
        recoveryPromptDismissed: false,
        updatedAtMs: now,
      });
    },
    [buildExercisesFromRoutine, settings.defaultRestCompoundSec, startDraft]
  );

  const startFromTodayPlan = useCallback(
    (day: TrainingProgramDay) => {
      const matchedRoutine = day.routineId
        ? routines.find(r => r.id === day.routineId && !r.deleted)
        : undefined;
      if (matchedRoutine) {
        return startFromRoutine(matchedRoutine);
      }
      const now = Date.now();
      const exercises: SessionExercise[] = [];
      for (const exId of day.exercises) {
        const def = getCatalogExerciseById(exId, customExercises);
        if (!def) continue;
        exercises.push(
          buildSessionExercise(
            def,
            sessions,
            settings.defaultRestCompoundSec,
            settings.defaultRestIsolationSec,
            exerciseOverrides[def.id]?.restSec,
            activeProgramMode === 'linear' ? 5 : undefined,
            undefined,
            undefined,
            activeProgramMode === 'linear' ? 5 : undefined,
            activeProgramMode === 'linear' ? 5 : undefined
          )
        );
      }
      return startDraft({
        id: makeId('ses'),
        name: day.label,
        routineId: day.routineId ?? null,
        startedAtMs: now,
        runningSinceMs: now,
        elapsedBeforeSec: 0,
        paused: false,
        backdated: false,
        activeExerciseIndex: 0,
        exercises,
        restEndsAtMs: null,
        restDurationSec: settings.defaultRestCompoundSec,
        restDoneAtMs: null,
        lastDoneAtMs: null,
        recoveryPromptDismissed: false,
        updatedAtMs: now,
      });
    },
    [
      activeProgramMode,
      customExercises,
      exerciseOverrides,
      routines,
      sessions,
      settings.defaultRestCompoundSec,
      settings.defaultRestIsolationSec,
      startDraft,
      startFromRoutine,
    ]
  );

  const startBackdatedWorkout = useCallback(
    (dateStr: string, timeStr: string, routine?: Routine | null) => {
      const startMs = parseBackdatedStartMs(dateStr, timeStr);
      const exercises = routine ? buildExercisesFromRoutine(routine) : [];
      return startDraft({
        id: makeId('ses'),
        name: routine ? routine.name : 'Past Workout',
        routineId: routine?.id ?? null,
        startedAtMs: startMs,
        runningSinceMs: null,
        elapsedBeforeSec: DEFAULT_BACKDATED_DURATION_SEC,
        paused: true,
        backdated: true,
        backdatedDate: dateStr,
        backdatedTime: timeStr,
        activeExerciseIndex: 0,
        exercises,
        restEndsAtMs: null,
        restDurationSec: settings.defaultRestCompoundSec,
        restDoneAtMs: null,
        lastDoneAtMs: null,
        recoveryPromptDismissed: true,
        updatedAtMs: Date.now(),
      });
    },
    [buildExercisesFromRoutine, settings.defaultRestCompoundSec, startDraft]
  );

  const startFromProposal = useCallback(
    (proposal: WorkoutProposalPayload) => {
      const now = Date.now();
      const exercises: SessionExercise[] = [];
      for (const item of proposal.exercises) {
        const def = getCatalogExerciseById(item.exerciseId, customExercises);
        if (!def) continue;
        exercises.push(
          buildSessionExercise(
            def,
            sessions,
            settings.defaultRestCompoundSec,
            settings.defaultRestIsolationSec,
            exerciseOverrides[def.id]?.restSec,
            Math.max(1, Math.min(8, item.sets || 3)),
            item.restSec
          )
        );
      }
      return startDraft({
        id: makeId('ses'),
        name: proposal.title || 'Suggested Workout',
        routineId: null,
        startedAtMs: now,
        runningSinceMs: now,
        elapsedBeforeSec: 0,
        paused: false,
        backdated: false,
        activeExerciseIndex: 0,
        exercises,
        restEndsAtMs: null,
        restDurationSec: settings.defaultRestCompoundSec,
        restDoneAtMs: null,
        lastDoneAtMs: null,
        recoveryPromptDismissed: false,
        updatedAtMs: now,
      });
    },
    [
      customExercises,
      exerciseOverrides,
      sessions,
      settings.defaultRestCompoundSec,
      settings.defaultRestIsolationSec,
      startDraft,
    ]
  );

  const expand = useCallback(() => setIsExpanded(true), []);
  const minimize = useCallback(() => setIsExpanded(false), []);
  const clearCompletedSummary = useCallback(() => setCompletedSummary(null), []);

  const togglePause = useCallback(() => {
    const now = Date.now();
    commitDraft(prev => {
      if (!prev) return null;
      // A backdated session's saved duration ignores the clock, so pausing means nothing there
      if (prev.backdated) return prev;
      if (prev.paused) {
        return {
          ...prev,
          paused: false,
          runningSinceMs: now,
          updatedAtMs: now,
        };
      }
      const addSec =
        prev.runningSinceMs != null ? Math.max(0, (now - prev.runningSinceMs) / 1000) : 0;
      return {
        ...prev,
        paused: true,
        elapsedBeforeSec: prev.elapsedBeforeSec + addSec,
        runningSinceMs: null,
        updatedAtMs: now,
      };
    });
  }, [commitDraft]);

  const dismissRecoveryPrompt = useCallback(() => {
    commitDraft(prev => (prev ? { ...prev, recoveryPromptDismissed: true } : null));
  }, [commitDraft]);

  const discardWorkout = useCallback(async () => {
    const current = draftRef.current;
    // Drop the draft first so a pending rest notification can never outlive it
    commitDraft(() => null);
    if (current) {
      await RestNotificationService.cancelRestEnd(current.id);
    }
    setIsExpanded(false);
    setCompletedSummary(null);
  }, [commitDraft]);

  const setActiveExerciseIndex = useCallback(
    (index: number) => {
      commitDraft(prev => {
        if (!prev || prev.exercises.length === 0) return prev;
        const clamped = Math.max(0, Math.min(prev.exercises.length - 1, index));
        return { ...prev, activeExerciseIndex: clamped, updatedAtMs: Date.now() };
      });
    },
    [commitDraft]
  );

  const addExercise = useCallback(
    (def: ExerciseDefinition): boolean => {
      if ((draftRef.current?.exercises.length ?? 0) >= MAX_SESSION_EXERCISES) return false;
      commitDraft(prev => {
        if (!prev) return null;
        if (prev.exercises.length >= MAX_SESSION_EXERCISES) return prev;
        const nextEx = buildSessionExercise(
          def,
          sessions,
          settings.defaultRestCompoundSec,
          settings.defaultRestIsolationSec,
          exerciseOverrides[def.id]?.restSec
        );
        const nextList = [...prev.exercises, nextEx];
        return {
          ...prev,
          exercises: nextList,
          activeExerciseIndex: nextList.length - 1,
          updatedAtMs: Date.now(),
        };
      });
      return true;
    },
    [
      commitDraft,
      exerciseOverrides,
      sessions,
      settings.defaultRestCompoundSec,
      settings.defaultRestIsolationSec,
    ]
  );

  const removeExercise = useCallback(
    (exUid: string) => {
      commitDraft(prev => {
        if (!prev) return null;
        const nextList = prev.exercises.filter(e => e.uid !== exUid);
        const nextIdx = Math.min(prev.activeExerciseIndex, Math.max(0, nextList.length - 1));
        return {
          ...prev,
          exercises: nextList,
          activeExerciseIndex: nextIdx,
          updatedAtMs: Date.now(),
        };
      });
    },
    [commitDraft]
  );

  const reorderExercise = useCallback(
    (fromIndex: number, toIndex: number) => {
      commitDraft(prev => {
        if (!prev) return null;
        if (
          fromIndex < 0 ||
          toIndex < 0 ||
          fromIndex >= prev.exercises.length ||
          toIndex >= prev.exercises.length ||
          fromIndex === toIndex
        ) {
          return prev;
        }
        const nextList = [...prev.exercises];
        const [moved] = nextList.splice(fromIndex, 1);
        nextList.splice(toIndex, 0, moved);
        return {
          ...prev,
          exercises: nextList,
          activeExerciseIndex: toIndex,
          updatedAtMs: Date.now(),
        };
      });
    },
    [commitDraft]
  );

  const swapExercise = useCallback(
    (exUid: string, replacement: ExerciseDefinition) => {
      commitDraft(prev => {
        if (!prev) return null;
        const prevSets = getPreviousPerformanceForExercise(replacement.id, sessions);
        const nextList = prev.exercises.map(ex => {
          if (ex.uid !== exUid) return ex;
          const restSec = resolveDefaultRestSec({
            exerciseUserOverrideSec: exerciseOverrides[replacement.id]?.restSec,
            catalogDefaultRestSec: replacement.defaultRestSec,
            isCompound: replacement.isCompound,
            defaultRestCompoundSec: settings.defaultRestCompoundSec,
            defaultRestIsolationSec: settings.defaultRestIsolationSec,
          });
          return {
            ...ex,
            swappedFromExerciseId: ex.swappedFromExerciseId ?? ex.exerciseId,
            exerciseId: replacement.id,
            name: replacement.name,
            primaryMuscle: replacement.primaryMuscle,
            exerciseType: replacement.exerciseType,
            restSec,
            sets: ex.sets.map((s, idx) => ({
              ...s,
              prevWeightKg: prevSets[idx]?.weightKg ?? null,
              prevReps: prevSets[idx]?.reps ?? null,
              prevDurationSec: prevSets[idx]?.durationSec ?? null,
            })),
          };
        });
        return { ...prev, exercises: nextList, updatedAtMs: Date.now() };
      });
    },
    [
      commitDraft,
      exerciseOverrides,
      sessions,
      settings.defaultRestCompoundSec,
      settings.defaultRestIsolationSec,
    ]
  );

  const updateExerciseNote = useCallback(
    (exUid: string, note: string) => {
      const target = draftRef.current?.exercises.find(e => e.uid === exUid);
      if (target) {
        void setExerciseOverride(target.exerciseId, { note });
      }
      commitDraft(prev => {
        if (!prev) return null;
        return {
          ...prev,
          exercises: prev.exercises.map(e => (e.uid === exUid ? { ...e, notes: note } : e)),
          updatedAtMs: Date.now(),
        };
      });
    },
    [commitDraft, setExerciseOverride]
  );

  const updateSessionNote = useCallback(
    (note: string) => {
      commitDraft(prev => (prev ? { ...prev, sessionNote: note, updatedAtMs: Date.now() } : null));
    },
    [commitDraft]
  );

  const setExerciseRestSec = useCallback(
    (exUid: string, sec: number, persistAsOverride: boolean = false) => {
      const clamped = Math.max(10, Math.min(600, Math.round(sec)));
      const target = draftRef.current?.exercises.find(e => e.uid === exUid);
      if (persistAsOverride && target) {
        void setExerciseOverride(target.exerciseId, { restSec: clamped });
      }
      commitDraft(prev => {
        if (!prev) return null;
        return {
          ...prev,
          exercises: prev.exercises.map(e => (e.uid === exUid ? { ...e, restSec: clamped } : e)),
          updatedAtMs: Date.now(),
        };
      });
    },
    [commitDraft, setExerciseOverride]
  );

  const toggleSupersetWithNext = useCallback(
    (exerciseIndex: number) => {
      commitDraft(prev => {
        if (!prev || exerciseIndex < 0 || exerciseIndex >= prev.exercises.length - 1) return prev;
        const nextList = [...prev.exercises];
        const a = nextList[exerciseIndex];
        const b = nextList[exerciseIndex + 1];
        if (a.supersetGroup && a.supersetGroup === b.supersetGroup) {
          nextList[exerciseIndex] = { ...a, supersetGroup: null };
          nextList[exerciseIndex + 1] = { ...b, supersetGroup: null };
        } else {
          const letter = a.supersetGroup || nextSupersetGroupLetter(prev.exercises);
          nextList[exerciseIndex] = { ...a, supersetGroup: letter };
          nextList[exerciseIndex + 1] = { ...b, supersetGroup: letter };
        }
        return { ...prev, exercises: nextList, updatedAtMs: Date.now() };
      });
    },
    [commitDraft]
  );

  const addSet = useCallback(
    (exUid: string, kind: SetKind = 'N') => {
      commitDraft(prev => {
        if (!prev) return null;
        return {
          ...prev,
          exercises: prev.exercises.map(ex => {
            if (ex.uid !== exUid) return ex;
            const last = ex.sets[ex.sets.length - 1];
            const prevSets = getPreviousPerformanceForExercise(ex.exerciseId, sessions);
            const p = prevSets[ex.sets.length];
            const created: WorkoutSet = {
              id: makeId('set'),
              kind,
              weightKg: last?.weightKg,
              reps: last?.reps,
              durationSec: last?.durationSec,
              distanceKm: last?.distanceKm,
              done: false,
              prevWeightKg: p?.weightKg ?? last?.prevWeightKg ?? null,
              prevReps: p?.reps ?? last?.prevReps ?? null,
              prevDurationSec: p?.durationSec ?? last?.prevDurationSec ?? null,
            };
            return { ...ex, sets: [...ex.sets, created] };
          }),
          updatedAtMs: Date.now(),
        };
      });
    },
    [commitDraft, sessions]
  );

  const insertWarmupSets = useCallback(
    (exUid: string, warmups: { weightKg: number; reps: number }[]) => {
      if (warmups.length === 0) return;
      commitDraft(prev => {
        if (!prev) return null;
        return {
          ...prev,
          exercises: prev.exercises.map(ex => {
            if (ex.uid !== exUid) return ex;
            const warmupRows: WorkoutSet[] = warmups.map(w => ({
              id: makeId('set'),
              kind: 'W',
              weightKg: w.weightKg,
              reps: w.reps,
              done: false,
              edited: true,
            }));
            const nonWarmup = ex.sets.filter(s => s.kind !== 'W');
            return { ...ex, sets: [...warmupRows, ...nonWarmup] };
          }),
          updatedAtMs: Date.now(),
        };
      });
    },
    [commitDraft]
  );

  const duplicateSet = useCallback(
    (exUid: string, setId: string) => {
      void haptics.impactLight();
      commitDraft(prev => {
        if (!prev) return null;
        return {
          ...prev,
          exercises: prev.exercises.map(ex => {
            if (ex.uid !== exUid) return ex;
            const idx = ex.sets.findIndex(s => s.id === setId);
            if (idx < 0) return ex;
            const copy: WorkoutSet = {
              ...ex.sets[idx],
              id: makeId('set'),
              done: false,
              completedAt: undefined,
            };
            const nextSets = [...ex.sets];
            nextSets.splice(idx + 1, 0, copy);
            return { ...ex, sets: nextSets };
          }),
          updatedAtMs: Date.now(),
        };
      });
    },
    [commitDraft]
  );

  const deleteSet = useCallback(
    (exUid: string, setId: string): { set: WorkoutSet; index: number } | null => {
      const current = draftRef.current;
      const ex = current?.exercises.find(e => e.uid === exUid);
      if (!ex) return null;
      const index = ex.sets.findIndex(s => s.id === setId);
      if (index < 0) return null;
      const deleted = ex.sets[index];
      commitDraft(prev => {
        if (!prev) return null;
        return {
          ...prev,
          exercises: prev.exercises.map(e =>
            e.uid === exUid ? { ...e, sets: e.sets.filter(s => s.id !== setId) } : e
          ),
          updatedAtMs: Date.now(),
        };
      });
      return { set: deleted, index };
    },
    [commitDraft]
  );

  const restoreDeletedSet = useCallback(
    (exUid: string, set: WorkoutSet, index: number) => {
      commitDraft(prev => {
        if (!prev) return null;
        return {
          ...prev,
          exercises: prev.exercises.map(e => {
            if (e.uid !== exUid) return e;
            const nextSets = [...e.sets];
            nextSets.splice(Math.min(index, nextSets.length), 0, set);
            return { ...e, sets: nextSets };
          }),
          updatedAtMs: Date.now(),
        };
      });
    },
    [commitDraft]
  );

  const updateSet = useCallback(
    (exUid: string, setId: string, patch: Partial<WorkoutSet>) => {
      commitDraft(prev => {
        if (!prev) return null;
        return {
          ...prev,
          exercises: prev.exercises.map(ex =>
            ex.uid === exUid
              ? {
                  ...ex,
                  sets: ex.sets.map(s =>
                    s.id === setId
                      ? {
                          ...s,
                          ...patch,
                          ...(patch.done === undefined && touchesValue(patch)
                            ? { edited: true }
                            : {}),
                        }
                      : s
                  ),
                }
              : ex
          ),
          updatedAtMs: Date.now(),
        };
      });
    },
    [commitDraft]
  );

  const copyPreviousSet = useCallback(
    (exUid: string, setId: string) => {
      commitDraft(prev => {
        if (!prev) return null;
        return {
          ...prev,
          exercises: prev.exercises.map(ex => {
            if (ex.uid !== exUid) return ex;
            return {
              ...ex,
              sets: ex.sets.map(s =>
                s.id === setId
                  ? {
                      ...s,
                      weightKg: s.prevWeightKg ?? s.weightKg,
                      reps: s.prevReps ?? s.reps,
                      durationSec: s.prevDurationSec ?? s.durationSec,
                      edited: true,
                    }
                  : s
              ),
            };
          }),
          updatedAtMs: Date.now(),
        };
      });
    },
    [commitDraft]
  );

  const copyAllPreviousSets = useCallback(
    (exUid: string) => {
      void haptics.impactLight();
      commitDraft(prev => {
        if (!prev) return null;
        return {
          ...prev,
          exercises: prev.exercises.map(ex => {
            if (ex.uid !== exUid) return ex;
            return {
              ...ex,
              sets: ex.sets.map(s => ({
                ...s,
                weightKg: s.prevWeightKg ?? s.weightKg,
                reps: s.prevReps ?? s.reps,
                durationSec: s.prevDurationSec ?? s.durationSec,
                edited: true,
              })),
            };
          }),
          updatedAtMs: Date.now(),
        };
      });
    },
    [commitDraft]
  );

  const applyProgressionTarget = useCallback(
    (exUid: string, targetWeightKg: number, targetReps: number) => {
      void haptics.impactLight();
      commitDraft(prev => {
        if (!prev) return null;
        return {
          ...prev,
          exercises: prev.exercises.map(ex => {
            if (ex.uid !== exUid) return ex;
            return {
              ...ex,
              sets: ex.sets.map(s =>
                s.done || s.kind === 'W'
                  ? s
                  : { ...s, weightKg: targetWeightKg, reps: targetReps, edited: true }
              ),
            };
          }),
          updatedAtMs: Date.now(),
        };
      });
    },
    [commitDraft]
  );

  const startRest = useCallback(
    (durationSec: number, exerciseName: string, setLabel?: string) => {
      const current = draftRef.current;
      if (!current || current.backdated) return;
      const safeSec = Math.max(5, Math.min(600, Math.round(durationSec)));
      const endsAt = Date.now() + safeSec * 1000;
      commitDraft(prev =>
        prev
          ? {
              ...prev,
              restEndsAtMs: endsAt,
              restDurationSec: safeSec,
              restDoneAtMs: null,
              restExerciseName: exerciseName,
              restSetLabel: setLabel,
              updatedAtMs: Date.now(),
            }
          : null
      );
      void RestNotificationService.scheduleRestEnd({
        sessionId: current.id,
        restEndsAtMs: endsAt,
        exerciseName,
        setLabel,
        enabled: settings.restNotificationEnabled,
      });
    },
    [commitDraft, settings.restNotificationEnabled]
  );

  const adjustRest = useCallback(
    (deltaSec: number) => {
      const current = draftRef.current;
      if (!current || current.restEndsAtMs == null) return;
      const now = Date.now();
      const nextEnds = Math.max(now + 3000, current.restEndsAtMs + deltaSec * 1000);
      const nextDuration = Math.max(5, Math.ceil((nextEnds - now) / 1000));
      commitDraft(prev =>
        prev
          ? {
              ...prev,
              restEndsAtMs: nextEnds,
              restDurationSec: Math.max(prev.restDurationSec, nextDuration),
              restDoneAtMs: null,
              updatedAtMs: now,
            }
          : null
      );
      void RestNotificationService.scheduleRestEnd({
        sessionId: current.id,
        restEndsAtMs: nextEnds,
        exerciseName: current.restExerciseName ?? 'Next set',
        setLabel: current.restSetLabel,
        enabled: settings.restNotificationEnabled,
      });
    },
    [commitDraft, settings.restNotificationEnabled]
  );

  const skipRest = useCallback(() => {
    const current = draftRef.current;
    if (!current) return;
    commitDraft(prev =>
      prev
        ? {
            ...prev,
            restEndsAtMs: null,
            restDoneAtMs: null,
            updatedAtMs: Date.now(),
          }
        : null
    );
    void RestNotificationService.cancelRestEnd(current.id);
  }, [commitDraft]);

  // Settles an expired rest from the wall clock. Safe to call from anywhere, any number of times.
  const onRestExpired = useCallback(() => {
    const current = draftRef.current;
    if (!current || current.restEndsAtMs == null) return;
    if (Date.now() < current.restEndsAtMs) return;
    if (settings.vibrateAtRestEnd && isExpandedRef.current && AppState.currentState === 'active') {
      void haptics.impactMedium();
    }
    commitDraft(prev =>
      prev && prev.restEndsAtMs != null && Date.now() >= prev.restEndsAtMs
        ? {
            ...prev,
            restEndsAtMs: null,
            restDoneAtMs: Date.now(),
            updatedAtMs: Date.now(),
          }
        : prev
    );
  }, [commitDraft, settings.vibrateAtRestEnd]);

  // Keeps rest state honest while the live screen is minimised (its own timer is unmounted)
  const restEndsAtMs = draft?.restEndsAtMs ?? null;
  useEffect(() => {
    if (restEndsAtMs == null) return;
    const timer = setTimeout(onRestExpired, Math.max(0, restEndsAtMs - Date.now()) + 20);
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') onRestExpired();
    });
    return () => {
      clearTimeout(timer);
      sub.remove();
    };
  }, [restEndsAtMs, onRestExpired]);

  // Turning reminders off mid-rest must also drop the already scheduled notification
  useEffect(() => {
    if (settings.restNotificationEnabled) return;
    const current = draftRef.current;
    if (current && current.restEndsAtMs != null) {
      void RestNotificationService.cancelRestEnd(current.id);
    }
  }, [settings.restNotificationEnabled]);

  const toggleSetDone = useCallback(
    (exUid: string, setId: string) => {
      const current = draftRef.current;
      if (!current) return;
      const exIdx = current.exercises.findIndex(e => e.uid === exUid);
      if (exIdx < 0) return;
      const ex = current.exercises[exIdx];
      const setIdx = ex.sets.findIndex(s => s.id === setId);
      if (setIdx < 0) return;
      const targetSet = ex.sets[setIdx];
      const becomingDone = !targetSet.done;
      const now = Date.now();
      const nowIso = new Date(now).toISOString();

      let nextRestArgs: { sec: number; exName: string; setLabel: string } | null = null;
      if (becomingDone) {
        void haptics.impactMedium();
        if (!current.backdated && shouldTriggerAutoRest(current.exercises, exUid, targetSet.kind)) {
          const def = getCatalogExerciseById(ex.exerciseId, customExercises);
          const restSec = resolveDefaultRestSec({
            setRestOverrideSec: targetSet.restOverrideSec,
            routineExerciseRestSec: ex.restSec,
            exerciseUserOverrideSec: exerciseOverrides[ex.exerciseId]?.restSec,
            catalogDefaultRestSec: def?.defaultRestSec,
            isCompound: def?.isCompound ?? true,
            defaultRestCompoundSec: settings.defaultRestCompoundSec,
            defaultRestIsolationSec: settings.defaultRestIsolationSec,
          });
          nextRestArgs = {
            sec: restSec,
            exName: ex.name,
            setLabel: `Set ${setIdx + 1}`,
          };
        }
      } else {
        void haptics.impactLight();
      }

      commitDraft(prev => {
        if (!prev) return null;
        return {
          ...prev,
          lastDoneAtMs: becomingDone ? now : prev.lastDoneAtMs,
          exercises: prev.exercises.map(item => {
            if (item.uid !== exUid) return item;
            return {
              ...item,
              sets: item.sets.map(s => {
                if (s.id !== setId) return s;
                if (!becomingDone) {
                  return { ...s, done: false, completedAt: undefined };
                }
                return {
                  ...s,
                  weightKg: s.weightKg ?? s.prevWeightKg ?? undefined,
                  reps: s.reps ?? s.prevReps ?? undefined,
                  durationSec: s.durationSec ?? s.prevDurationSec ?? undefined,
                  done: true,
                  completedAt: nowIso,
                };
              }),
            };
          }),
          updatedAtMs: now,
        };
      });

      if (nextRestArgs) {
        startRest(nextRestArgs.sec, nextRestArgs.exName, nextRestArgs.setLabel);
      }
    },
    [
      commitDraft,
      customExercises,
      exerciseOverrides,
      settings.defaultRestCompoundSec,
      settings.defaultRestIsolationSec,
      startRest,
    ]
  );

  const finalizeSessionInternal = useCallback(
    async (
      current: LiveWorkoutDraft,
      endMs: number,
      feeling?: SessionFeeling,
      sessionNote?: string
    ): Promise<WorkoutSession> => {
      await RestNotificationService.cancelRestEnd(current.id);
      const startedAtIso = new Date(current.startedAtMs).toISOString();
      const sessionDate =
        current.backdated && current.backdatedDate
          ? current.backdatedDate
          : toDateString(new Date(current.startedAtMs));

      const completedExercises = current.exercises
        .map(ex => ({
          ...ex,
          // `edited` is a draft-only flag, never persisted or synced
          sets: ex.sets.filter(s => s.done).map(stripDraftFlags),
        }))
        .filter(ex => ex.sets.length > 0);

      const rawDurSec = current.backdated
        ? Math.max(60, current.elapsedBeforeSec)
        : Math.max(
            60,
            Math.round(
              endMs === current.lastDoneAtMs
                ? (endMs - current.startedAtMs) / 1000
                : getElapsedSec(endMs)
            )
          );
      // Cardio logged after the fact still counts for its full length
      const durSec = Math.min(86400, sessionDurationSec(rawDurSec, completedExercises));
      // A backdated draft has no real "now": its end is its start plus the entered duration
      const endedAtMs = current.backdated
        ? current.startedAtMs + durSec * 1000
        : Math.max(current.startedAtMs + 60_000, endMs);
      const endedAtIso = new Date(endedAtMs).toISOString();

      const bodyWeightKg = userGoals.currentWeightKg || BIOMETRIC_DEFAULTS.currentWeightKg;
      const completedSets = completedExercises.reduce((sum, ex) => sum + ex.sets.length, 0);
      const totalVolumeKg = calculateSessionVolumeKg(
        completedExercises,
        bodyWeightKg,
        bwFactorByExerciseId
      );

      // A workout that crosses midnight overlaps step buckets stored under both days
      const endDate = toDateString(new Date(endedAtMs));
      const stepEntries = [
        ...(dailyLogs[sessionDate]?.stepEntries ?? []),
        ...(endDate !== sessionDate ? (dailyLogs[endDate]?.stepEntries ?? []) : []),
      ];
      const kcalEstimate = estimateWorkoutCalories({
        startedAt: startedAtIso,
        endedAt: endedAtIso,
        durationSec: durSec,
        exercises: completedExercises,
        bodyWeightKg,
        metByExerciseId,
        stepEntries,
      });

      const draftSession: WorkoutSession = {
        id: current.id,
        date: sessionDate,
        name: current.name.trim().slice(0, 150) || 'Workout',
        routineId: current.routineId ?? null,
        startedAt: startedAtIso,
        endedAt: endedAtIso,
        durationSec: durSec,
        exercises: completedExercises,
        totalVolumeKg,
        completedSets,
        estimatedGrossKcal: kcalEstimate.estimatedGrossKcal,
        estimatedNetKcal: kcalEstimate.estimatedNetKcal,
        overlapStepsKcal: kcalEstimate.overlapStepsKcal,
        countedKcal: kcalEstimate.countedKcal,
        prCount: 0,
        bodyWeightKg,
        feeling,
        note: sessionNote ?? current.sessionNote,
        backdated: current.backdated || undefined,
        updatedAt: new Date().toISOString(),
      };

      const prs = detectSessionPrs(draftSession, sessions, bodyWeightKg, bwFactorByExerciseId);
      const finalSession: WorkoutSession = {
        ...draftSession,
        prCount: prs.length,
        prRecords: prs,
      };

      // saveSession also upserts the day's training activity (TrainingContext), so no second write here
      await saveSession(finalSession);

      // Only the session that was actually scheduled moves the rotation on
      if (
        shouldAdvanceRotation(programs ?? [], activeProgram, {
          routineId: current.routineId,
          name: current.name,
          backdated: current.backdated,
        })
      ) {
        advanceProgramRotation();
      }

      commitDraft(() => null);
      setIsExpanded(false);
      setCompletedSummary({
        session: finalSession,
        prs,
        countedKcalAddedToBudget: settings.addWorkoutKcalToBudget,
      });
      haptics.impactMedium();
      return finalSession;
    },
    [
      activeProgram,
      advanceProgramRotation,
      bwFactorByExerciseId,
      commitDraft,
      dailyLogs,
      getElapsedSec,
      metByExerciseId,
      programs,
      saveSession,
      sessions,
      settings.addWorkoutKcalToBudget,
      userGoals.currentWeightKg,
    ]
  );

  const finish = useCallback(
    async (opts?: FinishOptions): Promise<FinishResult> => {
      const current = draftRef.current;
      if (!current) return { status: 'none' };
      if (finishingRef.current) return { status: 'busy' };
      if (!current.exercises.some(ex => ex.sets.some(s => s.done))) return { status: 'empty' };
      finishingRef.current = true;
      try {
        const endMs = opts?.endAtLastSet
          ? (current.lastDoneAtMs ?? current.startedAtMs + 60_000)
          : Date.now();
        const session = await finalizeSessionInternal(
          current,
          endMs,
          opts?.feeling,
          opts?.sessionNote
        );
        return { status: 'saved', session };
      } finally {
        finishingRef.current = false;
      }
    },
    [finalizeSessionInternal]
  );

  const finishWorkout = useCallback(
    async (feeling?: SessionFeeling, sessionNote?: string): Promise<WorkoutSession | null> => {
      const result = await finish({ feeling, sessionNote });
      return result.status === 'saved' ? result.session : null;
    },
    [finish]
  );

  const finishAtLastCompletedSet = useCallback(async (): Promise<WorkoutSession | null> => {
    const result = await finish({ endAtLastSet: true });
    return result.status === 'saved' ? result.session : null;
  }, [finish]);

  const needsRecoveryPrompt = useMemo(() => {
    if (!draft || draft.recoveryPromptDismissed || draft.backdated) return false;
    const referenceMs = draft.lastDoneAtMs ?? draft.startedAtMs;
    return recoveryClockMs - referenceMs >= RECOVERY_THRESHOLD_MS;
  }, [draft, recoveryClockMs]);

  const previousRoutineVolumeKg = useMemo(
    () => getLastRoutineVolumeKg(draft?.routineId, sessions),
    [draft?.routineId, sessions]
  );

  const suggestedTargets = useMemo<Record<string, ProgressionSuggestion>>(() => {
    if (!draft) return {};
    const weightUnit: WeightUnit = userGoals.weightUnit === 'lbs' ? 'lbs' : 'kg';
    const stepKg =
      weightUnit === 'lbs' && settings.weightStepLb != null
        ? displayToKg(settings.weightStepLb, 'lbs')
        : settings.weightStepKg;
    const out: Record<string, ProgressionSuggestion> = {};
    for (const ex of draft.exercises) {
      const suggestion = suggestNextTarget({
        exerciseId: ex.exerciseId,
        history: sessions,
        mode: activeProgramMode,
        repMin: ex.repMin ?? 8,
        repMax: ex.repMax ?? 12,
        weightStepKg: stepKg,
        weightUnit,
      });
      if (suggestion) {
        out[ex.uid] = suggestion;
      }
    }
    return out;
  }, [
    activeProgramMode,
    draft,
    sessions,
    settings.weightStepKg,
    settings.weightStepLb,
    userGoals.weightUnit,
  ]);

  const value = useMemo<TrainingSessionContextValue>(
    () => ({
      draft,
      draftHydrated,
      pendingStart,
      setPendingStart,
      isExpanded,
      needsRecoveryPrompt,
      completedSummary,
      previousRoutineVolumeKg,
      suggestedTargets,
      startEmptyWorkout,
      startBackdatedWorkout,
      startFromRoutine,
      startFromTodayPlan,
      startFromProposal,
      expand,
      minimize,
      clearCompletedSummary,
      togglePause,
      dismissRecoveryPrompt,
      finishAtLastCompletedSet,
      discardWorkout,
      setActiveExerciseIndex,
      addExercise,
      removeExercise,
      reorderExercise,
      swapExercise,
      updateExerciseNote,
      updateSessionNote,
      setExerciseRestSec,
      toggleSupersetWithNext,
      addSet,
      insertWarmupSets,
      duplicateSet,
      deleteSet,
      restoreDeletedSet,
      updateSet,
      toggleSetDone,
      copyPreviousSet,
      copyAllPreviousSets,
      applyProgressionTarget,
      startRest,
      adjustRest,
      skipRest,
      onRestExpired,
      finish,
      finishWorkout,
      getElapsedSec,
    }),
    [
      draft,
      draftHydrated,
      pendingStart,
      setPendingStart,
      isExpanded,
      needsRecoveryPrompt,
      completedSummary,
      previousRoutineVolumeKg,
      suggestedTargets,
      startEmptyWorkout,
      startBackdatedWorkout,
      startFromRoutine,
      startFromTodayPlan,
      startFromProposal,
      expand,
      minimize,
      clearCompletedSummary,
      togglePause,
      dismissRecoveryPrompt,
      finishAtLastCompletedSet,
      discardWorkout,
      setActiveExerciseIndex,
      addExercise,
      removeExercise,
      reorderExercise,
      swapExercise,
      updateExerciseNote,
      updateSessionNote,
      setExerciseRestSec,
      toggleSupersetWithNext,
      addSet,
      insertWarmupSets,
      duplicateSet,
      deleteSet,
      restoreDeletedSet,
      updateSet,
      toggleSetDone,
      copyPreviousSet,
      copyAllPreviousSets,
      applyProgressionTarget,
      startRest,
      adjustRest,
      skipRest,
      onRestExpired,
      finish,
      finishWorkout,
      getElapsedSec,
    ]
  );

  return (
    <TrainingSessionContext.Provider value={value}>{children}</TrainingSessionContext.Provider>
  );
};
