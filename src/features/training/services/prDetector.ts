import { calculateE1rm, calculateSetVolumeKg } from '@/services/domain/trainingMath';
import {
  PersistedPrRecord,
  PrRecordKind,
  TrackingType,
  WorkoutSession,
  WorkoutSet,
} from '../types/training.types';

export type PrKind = PrRecordKind;

export type PrHit = PersistedPrRecord;

export interface ExerciseBestBaseline {
  maxWeightKg: number;
  maxE1rmKg: number;
  maxSetVolumeKg: number;
  maxBwReps: number;
  bestRepsAtWeight: Record<string, number>;
}

/**
 * Computes prior personal bests for one exercise across completed sessions,
 * excluding any session matching `excludeSessionId`.
 * Uses each session's own recorded `bodyWeightKg` when available (never mutating legacy sessions).
 */
export function buildPriorExerciseBaseline(
  exerciseId: string,
  history: WorkoutSession[],
  exerciseType: TrackingType,
  bodyWeightKg: number,
  bwFactor: number = 0.65,
  excludeSessionId?: string
): ExerciseBestBaseline {
  const baseline: ExerciseBestBaseline = {
    maxWeightKg: 0,
    maxE1rmKg: 0,
    maxSetVolumeKg: 0,
    maxBwReps: 0,
    bestRepsAtWeight: {},
  };

  for (const session of history) {
    if (session.deleted) continue;
    if (excludeSessionId && session.id === excludeSessionId) continue;
    const matches = session.exercises.filter(ex => ex.exerciseId === exerciseId);
    if (matches.length === 0) continue;

    const sessionBw =
      session.bodyWeightKg != null && session.bodyWeightKg > 0
        ? session.bodyWeightKg
        : bodyWeightKg;

    for (const set of matches.flatMap(m => m.sets)) {
      if (!set.done || set.kind === 'W') continue;
      if (exerciseType === 'duration' || exerciseType === 'distance_duration') continue;

      const w = Math.max(0, Number(set.weightKg) || 0);
      const r = Math.floor(Number(set.reps) || 0);

      const vol = calculateSetVolumeKg(set, exerciseType, sessionBw, bwFactor);
      if (vol > baseline.maxSetVolumeKg) baseline.maxSetVolumeKg = vol;

      if (exerciseType === 'assisted') {
        continue;
      }

      if (w > baseline.maxWeightKg) baseline.maxWeightKg = w;

      const e1rm = calculateE1rm(w, r, set.rpe);
      if (e1rm > baseline.maxE1rmKg) baseline.maxE1rmKg = e1rm;

      if (w > 0 && r > 0) {
        const key = w.toFixed(2);
        baseline.bestRepsAtWeight[key] = Math.max(baseline.bestRepsAtWeight[key] ?? 0, r);
      }

      if (exerciseType === 'bodyweight_reps' && w === 0 && r > 0) {
        baseline.maxBwReps = Math.max(baseline.maxBwReps, r);
      }
    }
  }

  return baseline;
}

/**
 * Detects personal records on a single completed working set against prior history.
 */
export function detectSetPrs(
  exerciseId: string,
  exerciseName: string,
  set: WorkoutSet,
  baseline: ExerciseBestBaseline,
  exerciseType: TrackingType,
  bodyWeightKg: number,
  bwFactor: number = 0.65
): PrHit[] {
  if (!set.done || set.kind === 'W') return [];
  if (exerciseType === 'duration' || exerciseType === 'distance_duration') return [];

  const w = Math.max(0, Number(set.weightKg) || 0);
  const r = Math.floor(Number(set.reps) || 0);
  if (r <= 0 && w <= 0) return [];

  const hits: PrHit[] = [];

  const vol = calculateSetVolumeKg(set, exerciseType, bodyWeightKg, bwFactor);
  if (baseline.maxSetVolumeKg > 0 && vol > baseline.maxSetVolumeKg) {
    hits.push({
      kind: 'volume',
      exerciseId,
      exerciseName,
      setId: set.id,
      weightKg: w,
      reps: r,
      value: vol,
    });
  }

  if (exerciseType === 'assisted') {
    return hits;
  }

  if (
    (baseline.maxWeightKg > 0 || (exerciseType === 'bodyweight_reps' && baseline.maxBwReps > 0)) &&
    w > baseline.maxWeightKg
  ) {
    hits.push({
      kind: 'weight',
      exerciseId,
      exerciseName,
      setId: set.id,
      weightKg: w,
      reps: r,
      value: w,
    });
  }

  const e1rm = calculateE1rm(w, r, set.rpe);
  if (baseline.maxE1rmKg > 0 && e1rm > baseline.maxE1rmKg) {
    hits.push({
      kind: 'e1rm',
      exerciseId,
      exerciseName,
      setId: set.id,
      weightKg: w,
      reps: r,
      value: e1rm,
    });
  }

  if (w > 0 && r > 0 && baseline.maxWeightKg > 0) {
    const key = w.toFixed(2);
    const priorReps = baseline.bestRepsAtWeight[key];
    if (
      priorReps !== undefined &&
      r > priorReps &&
      (w >= baseline.maxWeightKg * 0.6 || priorReps > 0)
    ) {
      hits.push({
        kind: 'rep_ladder',
        exerciseId,
        exerciseName,
        setId: set.id,
        weightKg: w,
        reps: r,
        value: r,
      });
    }
  }

  if (
    exerciseType === 'bodyweight_reps' &&
    w === 0 &&
    r > 0 &&
    baseline.maxBwReps > 0 &&
    r > baseline.maxBwReps
  ) {
    hits.push({
      kind: 'bw_reps',
      exerciseId,
      exerciseName,
      setId: set.id,
      weightKg: 0,
      reps: r,
      value: r,
    });
  }

  return hits;
}

/**
 * Counts unique-per-exercise best PRs achieved in `session` compared strictly against earlier sessions.
 * Returns full `PersistedPrRecord[]` so sessions and analytics preserve every PR kind individually.
 */
export function detectSessionPrs(
  session: WorkoutSession,
  history: WorkoutSession[],
  bodyWeightKg: number,
  bwFactorByExercise?: Record<string, number>
): PersistedPrRecord[] {
  const sessionTime = Date.parse(session.startedAt) || 0;
  const sessionBw =
    session.bodyWeightKg != null && session.bodyWeightKg > 0 ? session.bodyWeightKg : bodyWeightKg;
  const priorHistory = history.filter(
    h => !h.deleted && h.id !== session.id && (Date.parse(h.startedAt) || 0) <= sessionTime
  );
  const allHits: PersistedPrRecord[] = [];

  for (const ex of session.exercises) {
    const bwFactor = bwFactorByExercise?.[ex.exerciseId] ?? 0.65;
    const baseline = buildPriorExerciseBaseline(
      ex.exerciseId,
      priorHistory,
      ex.exerciseType,
      bodyWeightKg,
      bwFactor,
      session.id
    );

    // If exercise has never been logged before, wait for a baseline to beat
    if (
      baseline.maxWeightKg === 0 &&
      baseline.maxE1rmKg === 0 &&
      baseline.maxSetVolumeKg === 0 &&
      baseline.maxBwReps === 0
    ) {
      continue;
    }

    const bestInSessionByKind = new Map<PrKind, PersistedPrRecord>();
    for (const s of ex.sets) {
      const setHits = detectSetPrs(
        ex.exerciseId,
        ex.name,
        s,
        baseline,
        ex.exerciseType,
        sessionBw,
        bwFactor
      );
      for (const hit of setHits) {
        const cur = bestInSessionByKind.get(hit.kind);
        if (!cur || hit.value > cur.value) {
          bestInSessionByKind.set(hit.kind, hit);
        }
      }
    }
    allHits.push(...bestInSessionByKind.values());
  }

  return allHits;
}
