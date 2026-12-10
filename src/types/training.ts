export type TrackingType =
  'weight_reps' | 'bodyweight_reps' | 'assisted' | 'duration' | 'distance_duration';

export type EquipmentType =
  | 'Barbell'
  | 'Dumbbell'
  | 'Cable'
  | 'Machine'
  | 'Kettlebell'
  | 'Band'
  | 'Bodyweight'
  | 'Cardio'
  | 'Other';

export type ExerciseLevel = 'Beginner' | 'Intermediate' | 'Advanced';

export type MuscleId =
  | 'chest'
  | 'upper-back'
  | 'lower-back'
  | 'deltoids'
  | 'trapezius'
  | 'biceps'
  | 'triceps'
  | 'forearm'
  | 'abs'
  | 'obliques'
  | 'quadriceps'
  | 'hamstring'
  | 'gluteal'
  | 'adductors'
  | 'calves';

export interface ExerciseDefinition {
  id: string;
  slug: string;
  name: string;
  exerciseType: TrackingType;
  equipment: EquipmentType;
  primaryMuscle: MuscleId;
  secondaryMuscles: MuscleId[];
  level: ExerciseLevel;
  isCompound: boolean;
  defaultRestSec?: number;
  met: number;
  aliases: string[];
  steps: string[];
  cues: string[];
  bwFactor?: number;
  isCustom?: boolean;
  archived?: boolean;
  deleted?: boolean;
  updatedAt?: string;
}

export type SetKind = 'N' | 'W' | 'D' | 'F';

export interface WorkoutSet {
  id: string;
  kind: SetKind;
  weightKg?: number;
  reps?: number;
  durationSec?: number;
  distanceKm?: number;
  rpe?: number;
  done: boolean;
  /** Draft-only: the user entered or copied a value. Stripped when the session is saved. */
  edited?: boolean;
  completedAt?: string;
  restOverrideSec?: number;
  prevWeightKg?: number | null;
  prevReps?: number | null;
  prevDurationSec?: number | null;
}

export interface SessionExercise {
  uid: string;
  exerciseId: string;
  name: string;
  primaryMuscle: MuscleId;
  exerciseType: TrackingType;
  restSec: number;
  repMin?: number;
  repMax?: number;
  supersetGroup?: string | null;
  notes?: string;
  swappedFromExerciseId?: string;
  sets: WorkoutSet[];
}

export type SessionFeeling = 'easy' | 'okay' | 'hard';

export type PrRecordKind = 'weight' | 'e1rm' | 'volume' | 'rep_ladder' | 'bw_reps';

export interface PersistedPrRecord {
  kind: PrRecordKind;
  exerciseId: string;
  exerciseName: string;
  setId: string;
  weightKg: number;
  reps: number;
  value: number;
}

export interface WorkoutSession {
  id: string;
  date: string; // local YYYY-MM-DD of startedAt
  name: string;
  routineId?: string | null;
  startedAt: string;
  endedAt: string;
  durationSec: number;
  exercises: SessionExercise[];
  totalVolumeKg: number;
  completedSets: number;
  estimatedGrossKcal: number;
  estimatedNetKcal: number;
  overlapStepsKcal: number;
  countedKcal: number;
  prCount: number;
  /** Optional persisted PR details for analytics & exercise history. */
  prRecords?: PersistedPrRecord[];
  /** Bodyweight (kg) recorded when the session was saved; absent on legacy sessions without fabricating history. */
  bodyWeightKg?: number;
  feeling?: SessionFeeling;
  note?: string;
  backdated?: boolean;
  deleted?: boolean;
  updatedAt: string;
}

export interface LiveWorkoutDraft {
  id: string;
  name: string;
  routineId?: string | null;
  startedAtMs: number;
  runningSinceMs: number | null;
  elapsedBeforeSec: number;
  paused: boolean;
  backdated: boolean;
  backdatedDate?: string;
  backdatedTime?: string;
  activeExerciseIndex: number;
  exercises: SessionExercise[];
  restEndsAtMs: number | null;
  restDurationSec: number;
  restDoneAtMs?: number | null;
  restExerciseName?: string;
  restSetLabel?: string;
  lastDoneAtMs: number | null;
  recoveryPromptDismissed?: boolean;
  sessionNote?: string;
  updatedAtMs: number;
}

export interface RoutineExercise {
  exerciseId: string;
  sets: number;
  repMin: number;
  repMax: number;
  targetWeightKg?: number;
  restSec?: number;
  supersetGroup?: string | null;
  notes?: string;
}

export interface Routine {
  id: string;
  name: string;
  archived: boolean;
  exercises: RoutineExercise[];
  lastDoneAt?: string;
  deleted?: boolean;
  updatedAt: string;
}

export interface TrainingProgramDay {
  label: string;
  routineId?: string;
  exercises: string[];
}

export interface TrainingProgram {
  id: string;
  name: string;
  goal: string;
  daysPerWeek: number;
  level: ExerciseLevel;
  equipmentLabel: string;
  weeks: number;
  progressionMode: 'double' | 'linear';
  days: TrainingProgramDay[];
}

export interface ActiveProgramState {
  programId: string;
  scheduleKind: 'weekdays' | 'rotation';
  weekdays: number[]; // 0=Sun..6=Sat
  /** Optional mapping from weekday (0..6) to custom routine ID. */
  routineWeekdays?: Record<string, string>;
  rotationIndex: number;
  weekNumber: number;
  skippedDate?: string;
  startedAt: string;
}

export interface GymProfile {
  id: string;
  name: string;
  preset: 'Commercial gym' | 'Home: dumbbells' | 'Bodyweight only' | 'Custom';
  equipment: EquipmentType[];
  barKg: number;
  availableBarsKg: number[];
  platesPairs: Record<string, number>;
  dumbbellMinKg: number;
  dumbbellMaxKg: number;
  dumbbellStepKg: number;
  machineStepKg: number;
  /** Optional increments for named machine types; older profiles use machineStepKg. */
  machineStepsKg?: Record<string, number>;
  deleted?: boolean;
  updatedAt: string;
}

export interface TrainingSettings {
  defaultRestCompoundSec: number; // default 120
  defaultRestIsolationSec: number; // default 90
  restNotificationEnabled: boolean;
  vibrateAtRestEnd: boolean;
  weightStepKg: number;
  weightStepLb?: number;
  rpeMode: 'off' | 'rpe' | 'rir';
  weeklyWorkoutGoal: number;
  muscleSetTarget?: number;
  keepScreenOn: boolean;
  bodyMapSex: 'male' | 'female';
  /** Refined Option C2: defaults false for Moderate+ TDEE multipliers; user-configurable */
  addWorkoutKcalToBudget: boolean;
}

export interface ExerciseUserOverride {
  restSec?: number;
  note?: string;
  hidden?: boolean;
  machineByGym?: Record<string, string>;
}

export interface TrainingMetaState {
  settings: TrainingSettings;
  activeProgram: ActiveProgramState | null;
  exerciseOverrides: Record<string, ExerciseUserOverride>;
  activeGymId: string;
  updatedAt: string;
}

export type TrainingSyncEntity =
  'workoutSessions' | 'routines' | 'customExercises' | 'gymProfiles' | 'trainingMeta';

export interface TrainingSyncQueueItem {
  operationId?: string;
  entity: TrainingSyncEntity;
  id: string;
  op: 'upsert' | 'delete';
  updatedAt: string;
}

export type TrainingHubRoute =
  | 'dashboard'
  | 'library'
  | 'exerciseDetail'
  | 'bodyMap'
  | 'trainFocus'
  | 'trainBuild'
  | 'routines'
  | 'routineEditor'
  | 'programDetail'
  | 'history'
  | 'sessionDetail'
  | 'progress'
  | 'exerciseProgress'
  | 'muscleHeatmap'
  | 'tools'
  | 'settings'
  | 'gymProfiles'
  | 'gymEditor'
  | 'customExercise'
  | 'licences'
  | 'tool'
  | 'profile'
  | 'gymPass'
  | 'notes'
  | 'noteEditor'
  | 'circuits'
  | 'recovery'
  | 'strengthAnalytics'
  | 'bodyweight'
  | 'bodyweightTrend'
  | 'timeline'
  | 'compare'
  | 'moments'
  | 'recap'
  | 'medals'
  | 'measurements';

export interface WorkoutProposalExercise {
  exerciseId: string;
  name: string;
  sets: number;
  reps: string;
  restSec: number;
}

export interface WorkoutProposalPayload {
  id: string;
  title: string;
  estMinutes: number;
  exercises: WorkoutProposalExercise[];
}

/** Minimal catalogue entry the AI card builders resolve model-proposed exercises against. */
export interface ExerciseRef {
  id: string;
  slug: string;
  name: string;
  aliases?: string[];
}
