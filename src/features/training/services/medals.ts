import { WorkoutSession } from '../types/training.types';
import { diffDays, longestStreak, workingSets } from './progressMath';
import { calculateE1rm } from '@/services/domain/trainingMath';

/** Medals are derived from history every time; only "seen" flags are stored. */

export type MedalMetric =
  'sessions' | 'sets' | 'volumeKg' | 'hours' | 'streak' | 'recordExercises' | 'routines';

export interface MedalDef {
  id: string;
  name: string;
  line: string;
  metric: MedalMetric;
  goal: number;
  icon:
    | 'barbell-outline'
    | 'albums-outline'
    | 'ribbon-outline'
    | 'flame-outline'
    | 'flame'
    | 'fitness-outline'
    | 'fitness'
    | 'barbell'
    | 'layers-outline'
    | 'layers'
    | 'time-outline'
    | 'time'
    | 'trophy-outline';
}

export const MEDALS: MedalDef[] = [
  {
    id: 'first-workout',
    name: 'First workout',
    line: 'One session in the bank.',
    metric: 'sessions',
    goal: 1,
    icon: 'barbell-outline',
  },
  {
    id: 'first-routine',
    name: 'First routine',
    line: 'A plan you can repeat.',
    metric: 'routines',
    goal: 1,
    icon: 'albums-outline',
  },
  {
    id: 'first-record',
    name: 'First record',
    line: 'A lift better than your last.',
    metric: 'recordExercises',
    goal: 1,
    icon: 'ribbon-outline',
  },
  {
    id: 'records-10',
    name: 'Ten records',
    line: 'Ten lifts you have beaten.',
    metric: 'recordExercises',
    goal: 10,
    icon: 'trophy-outline',
  },
  {
    id: 'streak-3',
    name: 'Three in a row',
    line: 'Three training days in a chain. This is how it starts.',
    metric: 'streak',
    goal: 3,
    icon: 'flame-outline',
  },
  {
    id: 'streak-7',
    name: 'Seven days',
    line: 'Seven training days without breaking the chain.',
    metric: 'streak',
    goal: 7,
    icon: 'flame-outline',
  },
  {
    id: 'streak-30',
    name: 'Thirty days',
    line: 'A month of showing up.',
    metric: 'streak',
    goal: 30,
    icon: 'flame',
  },
  {
    id: 'streak-100',
    name: 'One hundred days',
    line: 'Triple digits. Few get here.',
    metric: 'streak',
    goal: 100,
    icon: 'flame',
  },
  {
    id: 'w10',
    name: 'Ten workouts',
    line: 'Double digits.',
    metric: 'sessions',
    goal: 10,
    icon: 'fitness-outline',
  },
  {
    id: 'w50',
    name: 'Fifty workouts',
    line: 'It is a habit now.',
    metric: 'sessions',
    goal: 50,
    icon: 'fitness-outline',
  },
  {
    id: 'w100',
    name: 'One hundred workouts',
    line: 'Triple digits of training.',
    metric: 'sessions',
    goal: 100,
    icon: 'fitness',
  },
  {
    id: 'w365',
    name: 'Three hundred and sixty-five',
    line: 'A workout for every day of a year.',
    metric: 'sessions',
    goal: 365,
    icon: 'fitness',
  },
  {
    id: 'v1',
    name: 'One tonne',
    line: 'You have lifted 1,000 kg in total.',
    metric: 'volumeKg',
    goal: 1000,
    icon: 'barbell',
  },
  {
    id: 'v10',
    name: 'Ten tonnes',
    line: 'About a small truck.',
    metric: 'volumeKg',
    goal: 10000,
    icon: 'barbell',
  },
  {
    id: 'v100',
    name: 'One hundred tonnes',
    line: 'A blue whale, give or take.',
    metric: 'volumeKg',
    goal: 100000,
    icon: 'barbell',
  },
  {
    id: 's100',
    name: 'One hundred sets',
    line: 'Reps add up.',
    metric: 'sets',
    goal: 100,
    icon: 'layers-outline',
  },
  {
    id: 's1000',
    name: 'A thousand sets',
    line: 'One set at a time, a thousand times.',
    metric: 'sets',
    goal: 1000,
    icon: 'layers',
  },
  {
    id: 'h10',
    name: 'Ten hours',
    line: 'Ten hours under the bar.',
    metric: 'hours',
    goal: 10,
    icon: 'time-outline',
  },
  {
    id: 'h50',
    name: 'Fifty hours',
    line: 'More than two full days of work.',
    metric: 'hours',
    goal: 50,
    icon: 'time-outline',
  },
  {
    id: 'h100',
    name: 'One hundred hours',
    line: 'A serious chunk of life, well spent.',
    metric: 'hours',
    goal: 100,
    icon: 'time',
  },
];

export interface MedalState extends MedalDef {
  /** Current value of the metric (uncapped) */
  value: number;
  /** YYYY-MM-DD it was earned on, null while locked */
  won: string | null;
}

export interface MedalInput {
  sessions: WorkoutSession[];
  /** Routines the user has: only the count and a date (last done, else last edit) matter */
  routines: { updatedAt: string; lastDoneAt?: string; archived?: boolean; deleted?: boolean }[];
}

/**
 * Walks the sessions oldest to newest, keeping running totals; a medal is won on the day its
 * metric first reaches the goal. "Record exercises" counts exercises whose estimated 1RM was
 * beaten at least once after a first logged set.
 */
export function computeMedals({ sessions, routines }: MedalInput): MedalState[] {
  const ordered = sessions
    .filter(s => !s.deleted)
    .sort((a, b) => a.date.localeCompare(b.date) || a.startedAt.localeCompare(b.startedAt));
  const run: Record<MedalMetric, number> = {
    sessions: 0,
    sets: 0,
    volumeKg: 0,
    hours: 0,
    streak: 0,
    recordExercises: 0,
    routines: 0,
  };
  const won: Record<string, string> = {};
  const best = new Map<string, number>();
  const beaten = new Set<string>();
  const seenDates: string[] = [];

  const stamp = (date: string) => {
    for (const m of MEDALS) if (!won[m.id] && run[m.metric] >= m.goal) won[m.id] = date;
  };

  for (const s of ordered) {
    run.sessions += 1;
    run.sets += s.exercises.reduce((n, e) => n + workingSets(e.sets).length, 0);
    run.volumeKg += Number(s.totalVolumeKg) || 0;
    run.hours += (Number(s.durationSec) || 0) / 3600;
    seenDates.push(s.date);
    run.streak = longestStreak(seenDates);
    for (const ex of s.exercises) {
      if (ex.exerciseType !== 'weight_reps') continue;
      let cur = 0;
      for (const set of workingSets(ex.sets))
        cur = Math.max(cur, calculateE1rm(set.weightKg, set.reps, set.rpe));
      if (cur <= 0) continue;
      const prev = best.get(ex.exerciseId);
      if (prev !== undefined && cur > prev && !beaten.has(ex.exerciseId)) {
        beaten.add(ex.exerciseId);
        run.recordExercises = beaten.size;
      }
      best.set(ex.exerciseId, Math.max(prev ?? 0, cur));
    }
    stamp(s.date);
  }

  const liveRoutines = routines.filter(r => !r.deleted && !r.archived);
  run.routines = liveRoutines.length;
  if (liveRoutines.length) {
    const first = liveRoutines.map(r => (r.lastDoneAt ?? r.updatedAt).slice(0, 10)).sort()[0];
    if (!won['first-routine']) won['first-routine'] = first;
  }

  return MEDALS.map(m => ({ ...m, value: run[m.metric], won: won[m.id] ?? null }));
}

export interface MedalProgress {
  pct: number;
  caption: string;
}

export function medalProgress(m: MedalState): MedalProgress {
  const capped = Math.min(m.value, m.goal);
  const pct = Math.min(100, Math.round((capped / m.goal) * 100));
  if (m.metric === 'volumeKg')
    return {
      pct,
      caption: `${Math.round(capped).toLocaleString('en-US')} / ${m.goal.toLocaleString('en-US')} kg`,
    };
  if (m.metric === 'hours') return { pct, caption: `${Math.floor(capped)} / ${m.goal} h` };
  return { pct, caption: `${Math.floor(capped)} / ${m.goal}` };
}

/** Ids earned but not yet marked seen (drives the one-time celebration). */
export function unseenMedals(medals: MedalState[], seen: string[]): MedalState[] {
  const set = new Set(seen);
  return medals.filter(m => m.won && !set.has(m.id));
}

/** Days since a medal was won (for "new" labels). */
export const medalAgeDays = (m: MedalState, todayKey: string): number | null =>
  m.won ? diffDays(todayKey, m.won) : null;
