import type {
  ExerciseDefinition,
  GymProfile,
  Routine,
  TrainingMetaState,
  WorkoutSession,
} from '@/types/training';
import { sanitizeForFirestore } from '@/services/sync/schemas';
import { buildDefaultTrainingSettings } from './trainingDefaults';

const MAX_NAME_LEN = 150;
const MAX_DURATION_SEC = 86400;

function clampName(raw: string, fallback: string, maxLen: number = MAX_NAME_LEN): string {
  const clean = typeof raw === 'string' ? raw.trim().slice(0, maxLen) : '';
  return clean || fallback;
}

export function workoutSessionToFirestore(session: WorkoutSession): Record<string, unknown> {
  return sanitizeForFirestore({
    id: session.id,
    date: session.date,
    name: clampName(session.name, 'Workout'),
    ...(session.routineId !== undefined ? { routineId: session.routineId } : {}),
    startedAt: session.startedAt,
    endedAt: session.endedAt,
    durationSec: Math.min(MAX_DURATION_SEC, Math.max(0, Math.round(session.durationSec || 0))),
    exercises: session.exercises,
    totalVolumeKg: session.totalVolumeKg,
    completedSets: session.completedSets,
    estimatedGrossKcal: session.estimatedGrossKcal,
    estimatedNetKcal: session.estimatedNetKcal,
    overlapStepsKcal: session.overlapStepsKcal,
    countedKcal: session.countedKcal,
    prCount: session.prCount,
    ...(session.prRecords !== undefined ? { prRecords: session.prRecords } : {}),
    ...(session.bodyWeightKg !== undefined ? { bodyWeightKg: session.bodyWeightKg } : {}),
    ...(session.feeling !== undefined ? { feeling: session.feeling } : {}),
    ...(session.note !== undefined ? { note: session.note } : {}),
    ...(session.backdated !== undefined ? { backdated: session.backdated } : {}),
    ...(session.deleted !== undefined ? { deleted: session.deleted } : {}),
    updatedAt: session.updatedAt,
  });
}

export function workoutSessionFromFirestore(raw: unknown): WorkoutSession | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as WorkoutSession;
  if (!r.id || !r.date || !r.startedAt) return null;
  const out: WorkoutSession = {
    ...r,
    exercises: Array.isArray(r.exercises) ? r.exercises : [],
    updatedAt: r.updatedAt || r.endedAt || r.startedAt,
  };
  if (r.prRecords !== undefined && !Array.isArray(r.prRecords)) {
    delete out.prRecords;
  }
  if (
    r.bodyWeightKg !== undefined &&
    (typeof r.bodyWeightKg !== 'number' || !Number.isFinite(r.bodyWeightKg))
  ) {
    delete out.bodyWeightKg;
  }
  return out;
}

export function routineToFirestore(routine: Routine): Record<string, unknown> {
  return sanitizeForFirestore({
    id: routine.id,
    name: clampName(routine.name, 'Routine'),
    archived: !!routine.archived,
    exercises: routine.exercises,
    ...(routine.lastDoneAt !== undefined ? { lastDoneAt: routine.lastDoneAt } : {}),
    ...(routine.deleted !== undefined ? { deleted: routine.deleted } : {}),
    updatedAt: routine.updatedAt,
  });
}

export function routineFromFirestore(raw: unknown): Routine | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Routine;
  if (!r.id || !r.name) return null;
  return {
    ...r,
    archived: !!r.archived,
    exercises: Array.isArray(r.exercises) ? r.exercises : [],
    updatedAt: r.updatedAt || new Date(0).toISOString(),
  };
}

export function customExerciseToFirestore(exercise: ExerciseDefinition): Record<string, unknown> {
  return sanitizeForFirestore({
    id: exercise.id,
    slug: exercise.slug,
    name: clampName(exercise.name, 'Exercise'),
    exerciseType: exercise.exerciseType,
    equipment: exercise.equipment,
    primaryMuscle: exercise.primaryMuscle,
    secondaryMuscles: exercise.secondaryMuscles,
    level: exercise.level,
    isCompound: !!exercise.isCompound,
    ...(exercise.defaultRestSec !== undefined ? { defaultRestSec: exercise.defaultRestSec } : {}),
    met: exercise.met,
    aliases: exercise.aliases,
    steps: exercise.steps,
    cues: exercise.cues,
    ...(exercise.bwFactor !== undefined ? { bwFactor: exercise.bwFactor } : {}),
    isCustom: true,
    ...(exercise.archived !== undefined ? { archived: exercise.archived } : {}),
    ...(exercise.deleted !== undefined ? { deleted: exercise.deleted } : {}),
    updatedAt: exercise.updatedAt || new Date().toISOString(),
  });
}

export function customExerciseFromFirestore(raw: unknown): ExerciseDefinition | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as ExerciseDefinition;
  if (!r.id || !r.name) return null;
  return {
    ...r,
    isCustom: true,
    secondaryMuscles: Array.isArray(r.secondaryMuscles) ? r.secondaryMuscles : [],
    aliases: Array.isArray(r.aliases) ? r.aliases : [],
    steps: Array.isArray(r.steps) ? r.steps : [],
    cues: Array.isArray(r.cues) ? r.cues : [],
    updatedAt: r.updatedAt || new Date(0).toISOString(),
  };
}

export function gymProfileToFirestore(profile: GymProfile): Record<string, unknown> {
  return sanitizeForFirestore({
    id: profile.id,
    name: clampName(profile.name, 'Gym', 120),
    preset: profile.preset,
    equipment: profile.equipment,
    barKg: profile.barKg,
    availableBarsKg: profile.availableBarsKg,
    platesPairs: profile.platesPairs,
    dumbbellMinKg: profile.dumbbellMinKg,
    dumbbellMaxKg: profile.dumbbellMaxKg,
    dumbbellStepKg: profile.dumbbellStepKg,
    machineStepKg: profile.machineStepKg,
    ...(profile.machineStepsKg !== undefined ? { machineStepsKg: profile.machineStepsKg } : {}),
    ...(profile.deleted !== undefined ? { deleted: profile.deleted } : {}),
    updatedAt: profile.updatedAt,
  });
}

export function gymProfileFromFirestore(raw: unknown): GymProfile | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as GymProfile;
  if (!r.id || !r.name) return null;
  return {
    ...r,
    equipment: Array.isArray(r.equipment) ? r.equipment : ['Bodyweight'],
    availableBarsKg: Array.isArray(r.availableBarsKg) ? r.availableBarsKg : [20],
    updatedAt: r.updatedAt || new Date(0).toISOString(),
  };
}

export function trainingMetaToFirestore(meta: TrainingMetaState): Record<string, unknown> {
  return sanitizeForFirestore({
    settings: meta.settings,
    activeProgram: meta.activeProgram,
    exerciseOverrides: meta.exerciseOverrides,
    activeGymId: meta.activeGymId,
    updatedAt: meta.updatedAt,
  });
}

export function trainingMetaFromFirestore(raw: unknown): TrainingMetaState | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as TrainingMetaState;
  if (!r.settings) return null;
  return {
    ...r,
    settings: { ...buildDefaultTrainingSettings(), ...r.settings },
    exerciseOverrides: r.exerciseOverrides || {},
    updatedAt: r.updatedAt || new Date(0).toISOString(),
  };
}
