import { addDaysKey } from './progressMath';
import { FULL_DAY_NAMES, parseDateString, SHORT_MONTHS, toDateString } from '@/utils/dateUtils';
import { kgToDisplay, WeightUnit } from '@/utils/units';
import { ExerciseDefinition, MuscleId, WorkoutSession } from '../types/training.types';

/**
 * Pure rules behind the Train flow (choose a focus, build a session) and the Today hero's
 * "today's focus" state. No React, no storage.
 */

export type FocusFamily = 'push' | 'pull' | 'legs';

export const FOCUS_FAMILIES: Record<FocusFamily, { label: string; muscles: MuscleId[] }> = {
  push: { label: 'PUSH DAY', muscles: ['chest', 'deltoids', 'triceps'] },
  pull: { label: 'PULL DAY', muscles: ['upper-back', 'biceps', 'trapezius'] },
  legs: { label: 'LEG DAY', muscles: ['quadriceps', 'hamstring', 'gluteal', 'calves'] },
};

export interface MuscleGroup {
  id: 'chest-back' | 'shoulders-arms' | 'core' | 'legs';
  label: string;
  muscles: MuscleId[];
}

/** Muscle groups for Train step 1, in display order. Together they cover every MuscleId once. */
export const MUSCLE_GROUPS: MuscleGroup[] = [
  {
    id: 'chest-back',
    label: 'Chest & back',
    muscles: ['chest', 'upper-back', 'trapezius', 'lower-back'],
  },
  {
    id: 'shoulders-arms',
    label: 'Shoulders & arms',
    muscles: ['deltoids', 'biceps', 'triceps', 'forearm'],
  },
  { id: 'core', label: 'Core', muscles: ['abs', 'obliques'] },
  {
    id: 'legs',
    label: 'Legs',
    muscles: ['quadriceps', 'hamstring', 'gluteal', 'calves', 'adductors'],
  },
];

export const ALL_MUSCLES: MuscleId[] = MUSCLE_GROUPS.flatMap(g => g.muscles);

const FAMILY_ORDER: FocusFamily[] = ['push', 'pull', 'legs'];

const MUSCLE_FAMILY: Partial<Record<MuscleId, FocusFamily>> = {
  chest: 'push',
  deltoids: 'push',
  triceps: 'push',
  'upper-back': 'pull',
  'lower-back': 'pull',
  trapezius: 'pull',
  biceps: 'pull',
  forearm: 'pull',
  quadriceps: 'legs',
  hamstring: 'legs',
  gluteal: 'legs',
  adductors: 'legs',
  calves: 'legs',
};

export interface FocusSuggestion {
  family: FocusFamily;
  label: string;
  muscles: MuscleId[];
  /** False for a brand-new lifter: the family came from the weekday number. */
  hasHistory: boolean;
}

/**
 * Push / pull / legs cycle: the family after the one with the most sets in the latest session.
 * With no usable history the weekday number picks the family.
 */
export function suggestFocus(
  sessions: WorkoutSession[],
  today: Date = new Date()
): FocusSuggestion {
  const live = sessions.filter(s => !s.deleted);
  const last = [...live].sort(
    (a, b) => (Date.parse(b.startedAt) || 0) - (Date.parse(a.startedAt) || 0)
  )[0];

  const counts: Record<FocusFamily, number> = { push: 0, pull: 0, legs: 0 };
  for (const ex of last?.exercises ?? []) {
    const fam = MUSCLE_FAMILY[ex.primaryMuscle];
    if (fam) counts[fam] += ex.sets.filter(s => s.done).length || 1;
  }
  const top = FAMILY_ORDER.reduce((best, f) => (counts[f] > counts[best] ? f : best), 'push');
  const hasHistory = live.length > 0 && counts[top] > 0;

  const family: FocusFamily = hasHistory
    ? FAMILY_ORDER[(FAMILY_ORDER.indexOf(top) + 1) % FAMILY_ORDER.length]
    : FAMILY_ORDER[today.getDay() % FAMILY_ORDER.length];
  const def = FOCUS_FAMILIES[family];
  return { family, label: def.label, muscles: def.muscles, hasHistory };
}

/** Exercise ids the user has logged at least one finished set for. */
export function doneExerciseIds(sessions: WorkoutSession[]): Set<string> {
  const ids = new Set<string>();
  for (const s of sessions) {
    if (s.deleted) continue;
    for (const ex of s.exercises) if (ex.sets.some(set => set.done)) ids.add(ex.exerciseId);
  }
  return ids;
}

const rankOf = (ex: ExerciseDefinition, done: Set<string>): number => (done.has(ex.id) ? 1 : 0);

const byRank =
  (done: Set<string>) =>
  (a: ExerciseDefinition, b: ExerciseDefinition): number =>
    rankOf(b, done) - rankOf(a, done) || a.name.localeCompare(b.name);

/** Exercises whose primary or secondary muscle matches any selected muscle, best first. */
export function buildFocusPool(
  exercises: ExerciseDefinition[],
  selected: MuscleId[],
  done: Set<string>
): ExerciseDefinition[] {
  const usable = exercises.filter(ex => !ex.deleted && !ex.archived);
  const pool =
    selected.length === 0
      ? usable
      : usable.filter(
          ex =>
            selected.includes(ex.primaryMuscle) ||
            ex.secondaryMuscles.some(m => selected.includes(m))
        );
  return [...pool].sort(byRank(done));
}

export const DEFAULT_PICK_COUNT = 6;
export const BEGINNER_PICK_COUNT = 4;

/** Rough session length: the same estimate the dashboard's planned hero shows. */
export function estimateSessionMinutes(count: number): number {
  return Math.max(25, count * 10);
}

/**
 * The target a freshly added exercise starts with in a live session: 3 sets (the session builder's
 * floor) of the progression engine's default 8-12 rep range, or a timed / distance target for
 * duration and cardio exercises (45 s per set; 10 min and 1 km).
 */
export function defaultTargetFor(ex: Pick<ExerciseDefinition, 'exerciseType'>): string {
  if (ex.exerciseType === 'duration') return '3 sets × 45 sec';
  if (ex.exerciseType === 'distance_duration') return '1 km in 10 min';
  return '3 sets × 8–12 reps';
}

const LEVEL_SCORE: Record<string, number> = { Beginner: 2, Intermediate: 1 };
const EQUIPMENT_SCORE: Record<string, number> = {
  Machine: 2,
  Dumbbell: 2,
  Bodyweight: 2,
  Cable: 2,
  Barbell: 0,
};
const friendliness = (e: ExerciseDefinition): number =>
  (LEVEL_SCORE[e.level] ?? 0) * 10 + (EQUIPMENT_SCORE[e.equipment] ?? 1);

/**
 * Auto-picked session: the best primary-muscle exercise per chosen muscle, then fill to six,
 * preferring exercises whose primary muscle was chosen. With nothing chosen nothing is picked.
 * `beginnerMode` aims for four and prefers beginner-level, machine/dumbbell/bodyweight moves.
 */
export function defaultPicks(
  pool: ExerciseDefinition[],
  selected: MuscleId[],
  done: Set<string>,
  target: number = DEFAULT_PICK_COUNT,
  options: { beginnerMode?: boolean } = {}
): string[] {
  if (selected.length === 0) return [];
  const beginner = Boolean(options.beginnerMode);
  const goal = beginner ? BEGINNER_PICK_COUNT : target;
  const ordered = beginner ? [...pool].sort((a, b) => friendliness(b) - friendliness(a)) : pool;
  if (ordered.length <= goal) return ordered.map(e => e.id);
  const picks: string[] = [];
  for (const m of selected) {
    if (picks.length >= goal) break;
    const best = ordered.find(e => e.primaryMuscle === m && !picks.includes(e.id));
    if (best) picks.push(best.id);
  }
  const weight = (e: ExerciseDefinition) =>
    (selected.includes(e.primaryMuscle) ? 4 : 0) + rankOf(e, done);
  const rest = ordered.filter(e => !picks.includes(e.id)).sort((a, b) => weight(b) - weight(a));
  for (const e of rest) {
    if (picks.length >= goal) break;
    picks.push(e.id);
  }
  return picks;
}

/** Cardio pool for the "Or start with" tile. */
export function buildCardioPool(exercises: ExerciseDefinition[]): ExerciseDefinition[] {
  return exercises.filter(ex => !ex.deleted && !ex.archived && ex.equipment === 'Cardio');
}

/** "90x8 · 90x8" from the latest session that finished sets of this exercise, or null. */
export function lastSessionSummary(
  exerciseId: string,
  sessions: WorkoutSession[],
  unit: WeightUnit
): string | null {
  let latest: WorkoutSession | null = null;
  for (const s of sessions) {
    if (s.deleted) continue;
    const hit = s.exercises.some(e => e.exerciseId === exerciseId && e.sets.some(x => x.done));
    if (hit && (!latest || (Date.parse(s.startedAt) || 0) > (Date.parse(latest.startedAt) || 0)))
      latest = s;
  }
  if (!latest) return null;
  const ex = latest.exercises.find(e => e.exerciseId === exerciseId);
  const parts = (ex?.sets ?? [])
    .filter(set => set.done && set.kind !== 'W')
    .slice(0, 3)
    .map(set => {
      if (set.reps != null && set.weightKg != null && set.weightKg > 0)
        return `${kgToDisplay(set.weightKg, unit)}×${set.reps}`;
      if (set.reps != null) return `${set.reps} reps`;
      if (set.durationSec != null) return `${Math.round(set.durationSec / 60)} min`;
      return '';
    })
    .filter(Boolean);
  return parts.length ? parts.join(' · ') : null;
}

/** "Today", "Yesterday" or "3 days ago" for an ISO timestamp or a day key; '' when unreadable. */
export function relativeDayLabel(input: string, now: Date = new Date()): string {
  const d = /^\d{4}-\d{2}-\d{2}$/.test(input) ? parseDateString(input) : new Date(input);
  if (Number.isNaN(d.getTime())) return '';
  const a = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const b = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const days = Math.round((b - a) / 86400000);
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  return `${days} days ago`;
}

/** "Tuesday, Nov 17". */
export function formatLongDate(date: Date = new Date()): string {
  return `${FULL_DAY_NAMES[date.getDay()]}, ${SHORT_MONTHS[date.getMonth()]} ${date.getDate()}`;
}

export interface WeekStats {
  workouts: number;
  sets: number;
  prs: number;
  volumeKg: number;
}

/** Monday (local) of the week holding `date`, as a day key. */
export function mondayKey(date: Date = new Date()): string {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return toDateString(d);
}

/** Totals for the calendar week (Mon to Sun) holding `today`. Deleted sessions are ignored. */
export function computeWeekStats(sessions: WorkoutSession[], today: Date = new Date()): WeekStats {
  const start = mondayKey(today);
  const end = addDaysKey(start, 7);
  const out: WeekStats = { workouts: 0, sets: 0, prs: 0, volumeKg: 0 };
  for (const s of sessions) {
    if (s.deleted || s.date < start || s.date >= end) continue;
    out.workouts += 1;
    out.sets += s.completedSets || 0;
    out.prs += s.prCount || 0;
    out.volumeKg += s.totalVolumeKg || 0;
  }
  return out;
}

export type ActivityLevel = 0 | 1 | 2 | 3 | 4;

export interface ActivityCell {
  date: string;
  level: ActivityLevel;
  future: boolean;
}

/** Heat level of one day from its finished sets. */
export function activityLevel(sets: number): ActivityLevel {
  if (sets <= 0) return 0;
  if (sets <= 10) return 1;
  if (sets <= 18) return 2;
  if (sets <= 26) return 3;
  return 4;
}

/**
 * `weeks` columns (oldest first) of seven Mon-to-Sun cells ending with the current week, plus the
 * number of sessions inside the window.
 */
export function buildActivityGrid(
  sessions: WorkoutSession[],
  weeks: number = 12,
  today: Date = new Date()
): { columns: ActivityCell[][]; sessionCount: number } {
  const todayKey = toDateString(today);
  const monday = parseDateString(mondayKey(today));
  const setsByDate = new Map<string, number>();
  const countByDate = new Map<string, number>();
  for (const s of sessions) {
    if (s.deleted) continue;
    setsByDate.set(s.date, (setsByDate.get(s.date) ?? 0) + (s.completedSets || 0));
    countByDate.set(s.date, (countByDate.get(s.date) ?? 0) + 1);
  }
  let sessionCount = 0;
  const columns: ActivityCell[][] = [];
  for (let w = weeks - 1; w >= 0; w--) {
    const col: ActivityCell[] = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() - w * 7 + i);
      const key = toDateString(d);
      const n = countByDate.get(key) ?? 0;
      if (key <= todayKey) sessionCount += n;
      // A logged day with no finished sets still shows the lowest level
      const level =
        n > 0 ? (Math.max(1, activityLevel(setsByDate.get(key) ?? 0)) as ActivityLevel) : 0;
      col.push({ date: key, level, future: key > todayKey });
    }
    columns.push(col);
  }
  return { columns, sessionCount };
}
