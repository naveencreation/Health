import { displayToKg, kgToDisplay, WeightUnit } from '@/utils/units';
import { roundToStep } from '@/services/domain/trainingMath';
import { WorkoutSession } from '../types/training.types';

export interface ProgressionSuggestion {
  exerciseId: string;
  targetWeightKg: number;
  targetReps: number;
  reason: 'increase_weight' | 'add_rep' | 'rpe_hold' | 'deload_stall' | 'baseline';
  label: string;
  isDeload?: boolean;
}

export interface SuggestNextTargetInput {
  exerciseId: string;
  history: WorkoutSession[];
  mode?: 'double' | 'linear';
  repMin?: number;
  repMax?: number;
  weightStepKg?: number;
  weightUnit?: WeightUnit;
}

/**
 * Pure non-mutating progressive overload advisor:
 * - Double progression (default): bump weight when all working sets hit `repMax` with `lastRpe < 9.5`,
 *   hold on high RPE >= 9.5, otherwise step reps toward `repMax`.
 * - Linear progression (`5x5`): bump weight when all working sets hit `repMin`.
 * - Stall detection: 3 consecutive prior sessions with zero weight or avg-rep gain -> suggest optional -10% deload.
 */
export function suggestNextTarget(input: SuggestNextTargetInput): ProgressionSuggestion | null {
  const mode = input.mode ?? 'double';
  const repMin = Math.max(1, input.repMin ?? 8);
  const repMax = Math.max(repMin, input.repMax ?? 12);
  const stepKg = input.weightStepKg && input.weightStepKg > 0 ? input.weightStepKg : 2.5;
  const unit: WeightUnit = input.weightUnit === 'lbs' ? 'lbs' : 'kg';
  const fmt = (kg: number) => `${kgToDisplay(kg, unit)} ${unit}`;

  const matchingSessions = input.history
    .filter(s => !s.deleted)
    .map(session => {
      const ex = session.exercises.find(e => e.exerciseId === input.exerciseId);
      const working = ex?.sets.filter(s => s.done && s.kind !== 'W') ?? [];
      return working.length > 0 ? { startedAt: session.startedAt, working } : null;
    })
    .filter((item): item is NonNullable<typeof item> => item !== null)
    .sort((a, b) => (Date.parse(b.startedAt) || 0) - (Date.parse(a.startedAt) || 0));

  if (matchingSessions.length === 0) return null;

  const latest = matchingSessions[0].working;
  const lastWeight = Math.max(...latest.map(s => Number(s.weightKg) || 0));
  const avgReps = Math.round(
    latest.reduce((sum, s) => sum + (Number(s.reps) || 0), 0) / latest.length
  );
  const maxRpe = Math.max(...latest.map(s => (s.rpe != null ? Number(s.rpe) : 0)));

  // Stall check over latest 3 sessions
  if (matchingSessions.length >= 3) {
    const s0 = matchingSessions[0].working;
    const s1 = matchingSessions[1].working;
    const s2 = matchingSessions[2].working;
    const maxW = (sets: typeof latest) => Math.max(...sets.map(s => Number(s.weightKg) || 0));
    const avgR = (sets: typeof latest) =>
      sets.reduce((sum, s) => sum + (Number(s.reps) || 0), 0) / sets.length;

    const sameOrFlatWeight = maxW(s0) === maxW(s1) && maxW(s1) === maxW(s2);
    const noRepGain = avgR(s0) <= avgR(s1) && avgR(s1) <= avgR(s2);
    if (sameOrFlatWeight && noRepGain && lastWeight > stepKg) {
      const deloadWeight = Math.max(
        0,
        Math.min(lastWeight - stepKg, roundToStep(lastWeight * 0.9, stepKg))
      );
      return {
        exerciseId: input.exerciseId,
        targetWeightKg: deloadWeight,
        targetReps: repMin,
        reason: 'deload_stall',
        isDeload: true,
        label: `Stall detected · Try −10% deload (${fmt(deloadWeight)} × ${repMin})`,
      };
    }
  }

  if (maxRpe >= 9.5) {
    return {
      exerciseId: input.exerciseId,
      targetWeightKg: lastWeight,
      targetReps: Math.min(repMax, Math.max(repMin, avgReps)),
      reason: 'rpe_hold',
      label: `Hold ${fmt(lastWeight)} × ${Math.min(repMax, Math.max(repMin, avgReps))} (RPE ≥ 9.5)`,
    };
  }

  if (mode === 'linear') {
    const allHitMin = latest.every(s => (Number(s.reps) || 0) >= repMin);
    if (allHitMin) {
      const nextWeight = roundToStep(lastWeight + stepKg, stepKg);
      return {
        exerciseId: input.exerciseId,
        targetWeightKg: nextWeight,
        targetReps: repMin,
        reason: 'increase_weight',
        label: `Target ${fmt(nextWeight)} × ${repMin}`,
      };
    }
    return {
      exerciseId: input.exerciseId,
      targetWeightKg: lastWeight,
      targetReps: repMin,
      reason: 'add_rep',
      label: `Hold ${fmt(lastWeight)} × ${repMin}`,
    };
  }

  // Double progression
  const allHitMax = latest.every(s => (Number(s.reps) || 0) >= repMax);
  if (allHitMax) {
    const nextWeight = roundToStep(lastWeight + stepKg, stepKg);
    return {
      exerciseId: input.exerciseId,
      targetWeightKg: nextWeight,
      targetReps: repMin,
      reason: 'increase_weight',
      label: `Target ${fmt(nextWeight)} × ${repMin}–${repMax}`,
    };
  }

  const nextReps = Math.min(repMax, Math.max(repMin, avgReps + 1));
  return {
    exerciseId: input.exerciseId,
    targetWeightKg: lastWeight,
    targetReps: nextReps,
    reason: 'add_rep',
    label: `Target ${fmt(lastWeight)} × ${nextReps}`,
  };
}

// ---------------------------------------------------------------------------------------------
// Plain-words progression (live session LAST -> NEXT line).
//
// Pure port of the prototype rules (docs/training/prototype-v2/js/progression.js): a rule kind
// decides what NEXT means, a stall at the same load becomes a lighter suggestion, and the reason
// is a short phrase the UI shows after the target. Weights are kg; the UI converts for display.
// ---------------------------------------------------------------------------------------------

export type ProgressionKind = 'linear' | 'double' | 'volume' | 'amrap';

export interface ProgressionRule {
  kind: ProgressionKind;
  /** Weight jump in kg. */
  jumpKg: number;
  repMin: number;
  repMax: number;
  baseSets: number;
  maxSets: number;
  /** Sessions in a row at the same load without hitting the target before suggesting lighter. */
  deloadAfter: number;
  deloadPct: number;
  /** RPE above this on the last session blocks an increase. Null = no cap. */
  effortCap: number | null;
  repsOnly: boolean;
  /** Assisted machines: more weight means more help, so "heavier" lowers the number. */
  assisted: boolean;
  /** Rep target for the amrap rule (defaults to the first set's reps). */
  target: number | null;
  /** Unit the user reads in; lb snaps targets to the lb step grid instead of kg. */
  weightUnit?: WeightUnit;
}

export const DEFAULT_PROGRESSION_RULE: ProgressionRule = {
  kind: 'linear',
  jumpKg: 2.5,
  repMin: 8,
  repMax: 12,
  baseSets: 3,
  maxSets: 5,
  deloadAfter: 3,
  deloadPct: 10,
  effortCap: null,
  repsOnly: false,
  assisted: false,
  target: null,
};

export interface HistorySet {
  reps: number;
  weightKg: number;
  rpe?: number;
}

/** One past session of an exercise: its working sets, in order. */
export interface HistoryEntry {
  sets: HistorySet[];
}

export interface PlanSet {
  reps: number;
  weightKg: number;
}

export type NextDirection = 'up' | 'same' | 'down';

export interface NextPlan {
  sets: PlanSet[];
  dir: NextDirection;
  /** Plain words after the target, or null for a plain increase. */
  reason: string | null;
  /** Top set of the plan. */
  weightKg: number;
  reps: number;
  setCount: number;
}

const r2 = (n: number) => Math.round(n * 100) / 100;
const snapToKg = (w: number, step: number) => r2(Math.round(w / step) * step);

/** Done working sets per past session, most recent first. Sessions without any are dropped. */
export function buildWorkingHistory(
  exerciseId: string,
  sessions: WorkoutSession[]
): HistoryEntry[] {
  return sessions
    .filter(s => !s.deleted)
    .map(session => {
      const ex = session.exercises.find(e => e.exerciseId === exerciseId);
      const sets: HistorySet[] = (ex?.sets ?? [])
        .filter(s => s.done && s.kind !== 'W')
        .map(s => ({
          reps: Number(s.reps) || 0,
          weightKg: Number(s.weightKg) || 0,
          rpe: s.rpe != null ? Number(s.rpe) : undefined,
        }));
      return { startedAt: Date.parse(session.startedAt) || 0, sets };
    })
    .filter(h => h.sets.length > 0)
    .sort((a, b) => b.startedAt - a.startedAt)
    .map(h => ({ sets: h.sets }));
}

const topWeight = (sets: HistorySet[]) => sets.reduce((m, s) => Math.max(m, s.weightKg), 0);
const totalReps = (sets: HistorySet[]) => sets.reduce((n, s) => n + s.reps, 0);

/** Did this session hit the rule's target? */
export function hitTarget(sets: HistorySet[], rule: ProgressionRule): boolean {
  if (sets.length === 0) return false;
  const first = sets[0].reps;
  if (rule.repsOnly) return sets.every(s => s.reps >= first);
  if (rule.kind === 'double' || rule.kind === 'volume')
    return sets.every(s => s.reps >= rule.repMax);
  if (rule.kind === 'amrap') {
    const t = rule.target ?? first;
    return sets.every(s => s.reps >= t);
  }
  return sets.every(s => s.reps >= first);
}

/**
 * Consecutive most-recent sessions at the same load that did not hit the target. For range rules,
 * a session that added reps over the older one at that load is progress, not a stall.
 */
export function stallCount(history: HistoryEntry[], rule: ProgressionRule): number {
  if (history.length === 0) return 0;
  const load = topWeight(history[0].sets);
  const ranged = rule.kind === 'double' || rule.kind === 'volume';
  let n = 0;
  for (let i = 0; i < history.length; i++) {
    if (topWeight(history[i].sets) !== load) break;
    if (hitTarget(history[i].sets, rule)) break;
    if (ranged) {
      const older = history[i + 1];
      if (
        !older ||
        topWeight(older.sets) !== load ||
        totalReps(history[i].sets) > totalReps(older.sets)
      ) {
        break;
      }
    }
    n++;
  }
  return n;
}

function plan(sets: PlanSet[], dir: NextDirection, reason: string | null): NextPlan {
  const top = sets.reduce((m, s) =>
    s.weightKg > m.weightKg || (s.weightKg === m.weightKg && s.reps > m.reps) ? s : m
  );
  return { sets, dir, reason, weightKg: top.weightKg, reps: sets[0].reps, setCount: sets.length };
}

/**
 * The suggested next target for one exercise, from its past working sets (most recent first).
 * Null when there is no history.
 */
export function suggestNextPlan(
  history: HistoryEntry[],
  ruleIn?: Partial<ProgressionRule>
): NextPlan | null {
  const rule: ProgressionRule = { ...DEFAULT_PROGRESSION_RULE };
  for (const [k, v] of Object.entries(ruleIn ?? {})) {
    if (v !== undefined) (rule as unknown as Record<string, unknown>)[k] = v;
  }
  if (history.length === 0) return null;

  const last = history[0].sets;
  const first = last[0];
  const top = topWeight(last);
  const step = rule.jumpKg > 0 ? rule.jumpKg : 2.5;
  const sign = rule.assisted ? -1 : 1;
  const lb = rule.weightUnit === 'lbs';
  const stepLb = lb ? Math.max(0.1, kgToDisplay(step, 'lbs')) : step;
  // Round in display units on the lb grid, then back to kg (the store stays in kg)
  const snapTo = (w: number, st: number): number =>
    lb ? displayToKg(Math.round(kgToDisplay(w, 'lbs') / stepLb) * stepLb, 'lbs') : snapToKg(w, st);
  const copy = (s: HistorySet, patch: Partial<PlanSet> = {}): PlanSet => ({
    reps: s.reps,
    weightKg: s.weightKg,
    ...patch,
  });
  const same = (reason: string | null) =>
    plan(
      last.map(s => copy(s)),
      'same',
      reason
    );

  // Stalled at the same load: suggest lighter (or more help on an assisted machine).
  const need = rule.kind === 'amrap' ? 1 : rule.deloadAfter;
  if (!rule.repsOnly && top > 0 && need > 0) {
    const stalled = stallCount(history, rule);
    if (stalled >= need) {
      const factor = rule.assisted ? 1 + rule.deloadPct / 100 : 1 - rule.deloadPct / 100;
      const dw = snapTo(top * factor, step);
      const moved = rule.assisted ? dw > top : dw < top;
      if (moved) {
        return plan(
          last.map(s => copy(s, { weightKg: dw })),
          'down',
          `${rule.assisted ? 'more help' : 'lighter'}: ${stalled} workouts in a row without every rep`
        );
      }
    }
  }

  const hit = hitTarget(last, rule);
  const bump = (w: number, jumps = 1) =>
    lb
      ? Math.max(
          0,
          displayToKg(
            Math.round((kgToDisplay(w, 'lbs') + sign * stepLb * jumps) / stepLb) * stepLb,
            'lbs'
          )
        )
      : Math.max(0, r2(w + sign * step * jumps));
  let res: NextPlan;

  if (rule.repsOnly) {
    res = hit
      ? plan(
          last.map(s => copy(s, { reps: s.reps + 1 })),
          'up',
          null
        )
      : same('same reps until you hit every set');
  } else if (rule.kind === 'linear') {
    res = hit
      ? plan(
          last.map(s => copy(s, { reps: first.reps, weightKg: bump(top) })),
          'up',
          null
        )
      : plan(
          last.map(s => copy(s, { reps: first.reps })),
          'same',
          'same weight until you hit every rep'
        );
  } else if (rule.kind === 'double') {
    res = hit
      ? plan(
          last.map(s => copy(s, { reps: rule.repMin, weightKg: bump(top) })),
          'up',
          null
        )
      : plan(
          last.map(s => copy(s, { reps: Math.min(rule.repMax, s.reps + 1) })),
          'up',
          'same weight, one more rep'
        );
  } else if (rule.kind === 'volume') {
    if (hit) {
      if (last.length < rule.maxSets) {
        res = plan([...last.map(s => copy(s)), copy(last[last.length - 1])], 'up', 'one more set');
      } else {
        const base: PlanSet[] = [];
        for (let i = 0; i < rule.baseSets; i++)
          base.push({ reps: rule.repMin, weightKg: bump(top) });
        res = plan(base, 'up', null);
      }
    } else {
      res = plan(
        last.map(s => copy(s, { reps: Math.min(rule.repMax, s.reps + 1) })),
        'up',
        'same weight, one more rep'
      );
    }
  } else {
    // amrap: the last set is "as many as you can"
    const target = rule.target ?? first.reps;
    const lastSet = last[last.length - 1];
    const earlierOk = last.slice(0, -1).every(s => s.reps >= target);
    const reason = 'last set: as many as you can';
    if (earlierOk && lastSet.reps >= target * 2) {
      res = plan(
        last.map(s => copy(s, { reps: target, weightKg: bump(top, 2) })),
        'up',
        reason
      );
    } else if (earlierOk && lastSet.reps >= target) {
      res = plan(
        last.map(s => copy(s, { reps: target, weightKg: bump(top) })),
        'up',
        reason
      );
    } else {
      res = same(reason);
    }
  }

  // Effort cap: do not add load while grinding.
  if (rule.effortCap != null && res.dir === 'up') {
    const cap = rule.effortCap;
    if (last.some(s => s.rpe != null && s.rpe > cap)) {
      res = same(`same weight: last time went past RPE ${cap}`);
    }
  }
  return res;
}
