import { calculateE1rm, isCardioType } from '@/services/domain/trainingMath';
import { parseDateString, toDateString } from '@/utils/dateUtils';
import { ExerciseDefinition, MuscleId, WorkoutSession, WorkoutSet } from '../types/training.types';

/** Pure calculations behind the Progress screens. Everything is derived from session history. */

export type MuscleLookup = Record<
  string,
  Pick<ExerciseDefinition, 'primaryMuscle' | 'secondaryMuscles'>
>;

export const ALL_MUSCLES: MuscleId[] = [
  'chest',
  'upper-back',
  'lower-back',
  'deltoids',
  'trapezius',
  'biceps',
  'triceps',
  'forearm',
  'abs',
  'obliques',
  'quadriceps',
  'hamstring',
  'gluteal',
  'adductors',
  'calves',
];

/** Local calendar math on `YYYY-MM-DD` keys (no UTC conversion, DST safe). */
export function addDaysKey(key: string, days: number): string {
  const d = parseDateString(key);
  d.setDate(d.getDate() + days);
  return toDateString(d);
}

/** `a - b` in whole days. */
export function diffDays(a: string, b: string): number {
  const da = parseDateString(a);
  const db = parseDateString(b);
  return Math.round(
    (Date.UTC(da.getFullYear(), da.getMonth(), da.getDate()) -
      Date.UTC(db.getFullYear(), db.getMonth(), db.getDate())) /
      86400000
  );
}

/** Monday of the week holding `key`. */
export function weekStartKey(key: string): string {
  const dow = (parseDateString(key).getDay() + 6) % 7;
  return addDaysKey(key, -dow);
}

export const activeSessions = (sessions: WorkoutSession[]): WorkoutSession[] =>
  sessions.filter(s => !s.deleted).sort((a, b) => a.date.localeCompare(b.date));

export const workingSets = (sets: WorkoutSet[]): WorkoutSet[] =>
  sets.filter(s => s.done && s.kind !== 'W');

const sessionSetCount = (s: WorkoutSession): number =>
  s.completedSets ?? s.exercises.reduce((n, e) => n + workingSets(e.sets).length, 0);

export interface ProgressTotals {
  sessions: number;
  sets: number;
  seconds: number;
  volumeKg: number;
}

export function computeTotals(sessions: WorkoutSession[]): ProgressTotals {
  const t: ProgressTotals = { sessions: 0, sets: 0, seconds: 0, volumeKg: 0 };
  for (const s of sessions) {
    if (s.deleted) continue;
    t.sessions += 1;
    t.sets += sessionSetCount(s);
    t.seconds += Number(s.durationSec) || 0;
    t.volumeKg += Number(s.totalVolumeKg) || 0;
  }
  return t;
}

/** Volume (kg) lifted on the `days` days ending at `endKey`, inclusive. */
export function volumeInWindow(sessions: WorkoutSession[], endKey: string, days: number): number {
  const from = addDaysKey(endKey, -(days - 1));
  let v = 0;
  for (const s of sessions) {
    if (!s.deleted && s.date >= from && s.date <= endKey) v += Number(s.totalVolumeKg) || 0;
  }
  return v;
}

/** `buckets` consecutive buckets of `bucketDays` days, oldest first, for a small sparkline. */
export function volumeSpark(
  sessions: WorkoutSession[],
  endKey: string,
  buckets = 10,
  bucketDays = 3
): number[] {
  const out: number[] = [];
  for (let i = buckets - 1; i >= 0; i--) {
    out.push(volumeInWindow(sessions, addDaysKey(endKey, -i * bucketDays), bucketDays));
  }
  return out;
}

export function trainedDateSet(sessions: WorkoutSession[]): Set<string> {
  const set = new Set<string>();
  for (const s of sessions) if (!s.deleted) set.add(s.date);
  return set;
}

/**
 * Training streak in days: consecutive training days where one rest day between two sessions
 * does not break the chain (a gap of up to 2 days). The chain is "alive" while the last session
 * is no older than 2 days, so a rest day today does not zero it.
 */
export function trainingStreak(sessions: WorkoutSession[], todayKey: string): number {
  const dates = [...trainedDateSet(sessions)].filter(d => d <= todayKey).sort();
  if (dates.length === 0) return 0;
  if (diffDays(todayKey, dates[dates.length - 1]) > 2) return 0;
  let n = 1;
  for (let i = dates.length - 1; i > 0; i--) {
    if (diffDays(dates[i], dates[i - 1]) <= 2) n++;
    else break;
  }
  return n;
}

/** Longest chain ever reached, same rule as `trainingStreak`. */
export function longestStreak(dates: string[]): number {
  const sorted = [...new Set(dates)].sort();
  let best = 0;
  let run = 0;
  for (let i = 0; i < sorted.length; i++) {
    run = i > 0 && diffDays(sorted[i], sorted[i - 1]) <= 2 ? run + 1 : 1;
    best = Math.max(best, run);
  }
  return best;
}

/** Training days in the week (Monday start) holding `todayKey`. */
export function trainedDaysThisWeek(sessions: WorkoutSession[], todayKey: string): number {
  const ws = weekStartKey(todayKey);
  const set = trainedDateSet(sessions);
  let n = 0;
  for (let i = 0; i < 7; i++) if (set.has(addDaysKey(ws, i))) n++;
  return n;
}

export interface HeatCell {
  date: string;
  /** 0 none, 1..4 by volume rank, future days are 0 */
  level: 0 | 1 | 2 | 3 | 4;
  future: boolean;
}
export interface HeatColumn {
  label: string;
  cells: HeatCell[];
}

const MONTH_ABBR = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

/** Weekday grid of the last `weeks` weeks (Monday on top). Level = rank of that day's volume. */
export function buildHeatGrid(
  sessions: WorkoutSession[],
  todayKey: string,
  weeks = 12
): HeatColumn[] {
  const start = addDaysKey(weekStartKey(todayKey), -7 * (weeks - 1));
  const vols: Record<string, number> = {};
  for (const s of sessions) {
    if (s.deleted || s.date < start) continue;
    vols[s.date] = (vols[s.date] ?? 0) + (Number(s.totalVolumeKg) || 0);
  }
  const trained = trainedDateSet(sessions);
  const lifted = Object.keys(vols)
    .filter(k => vols[k] > 0)
    .sort((a, b) => vols[a] - vols[b]);
  const level: Record<string, 1 | 2 | 3 | 4> = {};
  lifted.forEach((k, i) => {
    level[k] = (1 + Math.min(3, Math.floor((i / lifted.length) * 4))) as 1 | 2 | 3 | 4;
  });
  const cols: HeatColumn[] = [];
  let prevMonth = -1;
  for (let w = 0; w < weeks; w++) {
    const ws = addDaysKey(start, 7 * w);
    const month = parseDateString(ws).getMonth();
    const cells: HeatCell[] = [];
    for (let i = 0; i < 7; i++) {
      const date = addDaysKey(ws, i);
      const future = date > todayKey;
      cells.push({
        date,
        future,
        level: future ? 0 : (level[date] ?? (trained.has(date) ? 1 : 0)),
      });
    }
    cols.push({ label: month !== prevMonth ? MONTH_ABBR[month] : '', cells });
    prevMonth = month;
  }
  return cols;
}

/** Primary muscle gets 1 set per working set, secondary muscles 0.5. */
export function setsByMuscle(
  sessions: WorkoutSession[],
  lookup: MuscleLookup,
  fromKey: string,
  toKey: string
): Record<MuscleId, number> {
  const out = Object.fromEntries(ALL_MUSCLES.map(m => [m, 0])) as Record<MuscleId, number>;
  for (const s of sessions) {
    if (s.deleted || s.date < fromKey || s.date > toKey) continue;
    for (const ex of s.exercises) {
      // Cardio is timed, not a muscle working set
      if (isCardioType(ex.exerciseType)) continue;
      const n = workingSets(ex.sets).length;
      if (!n) continue;
      const meta = lookup[ex.exerciseId];
      const prim = meta?.primaryMuscle ?? ex.primaryMuscle;
      out[prim] = (out[prim] ?? 0) + n;
      for (const sec of meta?.secondaryMuscles ?? []) {
        if (sec !== prim) out[sec] = (out[sec] ?? 0) + n / 2;
      }
    }
  }
  return out;
}

export interface RadarAxis {
  id: string;
  label: string;
  sets: number;
}

const RADAR_GROUPS: { id: string; label: string; muscles: MuscleId[] }[] = [
  { id: 'chest', label: 'Chest', muscles: ['chest'] },
  { id: 'back', label: 'Back', muscles: ['upper-back', 'lower-back', 'trapezius'] },
  { id: 'shoulders', label: 'Shoulders', muscles: ['deltoids'] },
  { id: 'arms', label: 'Arms', muscles: ['biceps', 'triceps', 'forearm'] },
  { id: 'core', label: 'Core', muscles: ['abs', 'obliques'] },
  {
    id: 'legs',
    label: 'Legs',
    muscles: ['quadriceps', 'hamstring', 'gluteal', 'adductors', 'calves'],
  },
];

export function radarFromSets(sets: Record<MuscleId, number>): RadarAxis[] {
  return RADAR_GROUPS.map(g => ({
    id: g.id,
    label: g.label,
    sets: Math.round(g.muscles.reduce((n, m) => n + (sets[m] ?? 0), 0)),
  }));
}

/** One-line read of a radar: what needs more work. */
export function radarSummary(axes: RadarAxis[]): string {
  const total = axes.reduce((n, a) => n + a.sets, 0);
  if (total < 12) return 'Train a few days to see your balance';
  const max = Math.max(...axes.map(a => a.sets), 1);
  const low = axes.filter(a => a.sets < max / 2).map(a => a.label);
  return low.length ? `Needs more: ${low.slice(0, 3).join(', ')}` : 'Good balance so far';
}

export interface WeekBar {
  date: string;
  sets: number;
}

/** Working sets per day for the Monday-start week holding `todayKey`. */
export function weekSetBars(sessions: WorkoutSession[], todayKey: string): WeekBar[] {
  const ws = weekStartKey(todayKey);
  const bars: WeekBar[] = [];
  for (let i = 0; i < 7; i++) {
    const date = addDaysKey(ws, i);
    let sets = 0;
    for (const s of sessions) if (!s.deleted && s.date === date) sets += sessionSetCount(s);
    bars.push({ date, sets });
  }
  return bars;
}

export interface ExercisePoint {
  date: string;
  e1rmKg: number;
  topKg: number;
}

/** Best estimated 1RM and heaviest set per day for one exercise, oldest first. */
export function exerciseSeries(sessions: WorkoutSession[], exerciseId: string): ExercisePoint[] {
  const byDate = new Map<string, ExercisePoint>();
  for (const s of sessions) {
    if (s.deleted) continue;
    for (const ex of s.exercises) {
      if (ex.exerciseId !== exerciseId || ex.exerciseType !== 'weight_reps') continue;
      for (const set of workingSets(ex.sets)) {
        const w = Number(set.weightKg) || 0;
        const r = Number(set.reps) || 0;
        if (w <= 0 || r <= 0) continue;
        const e = calculateE1rm(w, r, set.rpe);
        const cur = byDate.get(s.date) ?? { date: s.date, e1rmKg: 0, topKg: 0 };
        cur.e1rmKg = Math.max(cur.e1rmKg, e);
        cur.topKg = Math.max(cur.topKg, w);
        byDate.set(s.date, cur);
      }
    }
  }
  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
}

export interface TrackedExercise {
  id: string;
  name: string;
  /** Days with a logged weighted set */
  days: number;
}

/** Weighted exercises logged on at least two different days, most logged first. */
export function trackedExercises(sessions: WorkoutSession[]): TrackedExercise[] {
  const names = new Map<string, string>();
  const days = new Map<string, Set<string>>();
  for (const s of sessions) {
    if (s.deleted) continue;
    for (const ex of s.exercises) {
      if (ex.exerciseType !== 'weight_reps') continue;
      const has = workingSets(ex.sets).some(
        x => (Number(x.weightKg) || 0) > 0 && (Number(x.reps) || 0) > 0
      );
      if (!has) continue;
      names.set(ex.exerciseId, ex.name);
      const set = days.get(ex.exerciseId) ?? new Set<string>();
      set.add(s.date);
      days.set(ex.exerciseId, set);
    }
  }
  return [...days.entries()]
    .filter(([, set]) => set.size >= 2)
    .map(([id, set]) => ({ id, name: names.get(id) ?? id, days: set.size }))
    .sort((a, b) => b.days - a.days || a.name.localeCompare(b.name));
}

export interface RecordRow {
  exerciseId: string;
  name: string;
  e1rmKg: number;
  weightKg: number;
  date: string;
}

/** Best estimated 1RM per weighted exercise, strongest first. */
export function personalRecords(sessions: WorkoutSession[]): RecordRow[] {
  const best = new Map<string, RecordRow>();
  for (const s of sessions) {
    if (s.deleted) continue;
    for (const ex of s.exercises) {
      if (ex.exerciseType !== 'weight_reps') continue;
      for (const set of workingSets(ex.sets)) {
        const w = Number(set.weightKg) || 0;
        const r = Number(set.reps) || 0;
        if (w <= 0 || r <= 0) continue;
        const e = calculateE1rm(w, r, set.rpe);
        const cur = best.get(ex.exerciseId);
        if (!cur || e > cur.e1rmKg) {
          best.set(ex.exerciseId, {
            exerciseId: ex.exerciseId,
            name: ex.name,
            e1rmKg: e,
            weightKg: w,
            date: s.date,
          });
        }
      }
    }
  }
  return [...best.values()].sort((a, b) => b.e1rmKg - a.e1rmKg);
}

export type StrengthLevel = 'Beginner' | 'Novice' | 'Intermediate' | 'Advanced' | 'Elite';
const LEVELS: StrengthLevel[] = ['Beginner', 'Novice', 'Intermediate', 'Advanced', 'Elite'];

/** Level 0..4 from estimated 1RM relative to bodyweight (0.4x per step). */
export function strengthLevel(
  e1rmKg: number,
  bodyKg: number
): { index: number; label: StrengthLevel; ratio: number } {
  const ratio = bodyKg > 0 ? e1rmKg / bodyKg : 0;
  const index = Math.max(0, Math.min(4, Math.floor(ratio / 0.4)));
  return { index, label: LEVELS[index], ratio: Math.round(ratio * 100) / 100 };
}

export type RecoveryZone = 'fatigued' | 'recovering' | 'ready';
export interface RecoveryInfo {
  /** 0..1 recovered */
  pct: number;
  zone: RecoveryZone;
  /** hours until 50% / 80% recovered (0 when already there) */
  t50: number;
  t80: number;
}

/**
 * Decaying-fatigue model: each session adds fatigue per muscle (working sets / 8, capped at 1.6)
 * that decays with a 16 h time constant (longer after very hard sessions). `speed` scales the
 * constant (1.35 slower, 0.75 faster).
 */
export function recoveryByMuscle(
  sessions: WorkoutSession[],
  lookup: MuscleLookup,
  nowMs: number,
  speed = 1
): Record<MuscleId, RecoveryInfo> {
  const doses: { endMs: number; dose: Partial<Record<MuscleId, number>> }[] = [];
  for (const s of sessions) {
    if (s.deleted) continue;
    const endMs = Date.parse(s.endedAt) || Date.parse(s.startedAt);
    if (!Number.isFinite(endMs)) continue;
    const dose: Partial<Record<MuscleId, number>> = {};
    for (const ex of s.exercises) {
      const n = workingSets(ex.sets).length;
      if (!n) continue;
      const meta = lookup[ex.exerciseId];
      const prim = meta?.primaryMuscle ?? ex.primaryMuscle;
      dose[prim] = (dose[prim] ?? 0) + n;
      for (const sec of meta?.secondaryMuscles ?? []) {
        if (sec !== prim) dose[sec] = (dose[sec] ?? 0) + n / 2;
      }
    }
    doses.push({ endMs, dose });
  }
  const fatigueAt = (m: MuscleId, atMs: number): number => {
    let f = 0;
    for (const { endMs, dose } of doses) {
      const hours = (atMs - endMs) / 3600000;
      const raw = dose[m];
      if (hours < 0 || !raw) continue;
      const d = Math.min(1.6, raw / 8);
      const tau = 16 * speed * (1 + 0.5 * Math.max(0, d - 1));
      f += d * Math.exp(-hours / tau);
    }
    return f;
  };
  const out = {} as Record<MuscleId, RecoveryInfo>;
  for (const m of ALL_MUSCLES) {
    const pct = Math.max(0, Math.min(1, 1 - fatigueAt(m, nowMs)));
    let t50 = 0;
    let t80 = 0;
    if (pct < 0.8) {
      for (let h = 1; h <= 240; h++) {
        const r = 1 - fatigueAt(m, nowMs + h * 3600000);
        if (!t50 && r >= 0.5) t50 = h;
        if (r >= 0.8) {
          t80 = h;
          break;
        }
      }
    }
    out[m] = { pct, zone: pct < 0.5 ? 'fatigued' : pct < 0.8 ? 'recovering' : 'ready', t50, t80 };
  }
  return out;
}

/** Whole days since each muscle last had a working set; null when never trained. */
export function daysSinceTrained(
  sessions: WorkoutSession[],
  lookup: MuscleLookup,
  todayKey: string
): Record<MuscleId, number | null> {
  const out = Object.fromEntries(ALL_MUSCLES.map(m => [m, null])) as Record<
    MuscleId,
    number | null
  >;
  for (const s of sessions) {
    if (s.deleted || s.date > todayKey) continue;
    const n = diffDays(todayKey, s.date);
    for (const ex of s.exercises) {
      if (!workingSets(ex.sets).length) continue;
      const meta = lookup[ex.exerciseId];
      const muscles = [meta?.primaryMuscle ?? ex.primaryMuscle, ...(meta?.secondaryMuscles ?? [])];
      for (const m of muscles) if (out[m] === null || n < (out[m] as number)) out[m] = n;
    }
  }
  return out;
}

/** Heat tier 0..4 from a 0..1 ratio (same bands as the heatmap screen). */
export function ratioToTier(ratio: number): 0 | 1 | 2 | 3 | 4 {
  if (ratio <= 0) return 0;
  if (ratio < 0.35) return 1;
  if (ratio < 0.7) return 2;
  if (ratio < 1) return 3;
  return 4;
}
