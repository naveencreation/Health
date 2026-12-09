import { calculateE1rm } from '@/services/domain/trainingMath';
import { MuscleId, WorkoutSession } from '../types/training.types';
import { MedalState } from './medals';
import {
  ALL_MUSCLES,
  MuscleLookup,
  activeSessions,
  setsByMuscle,
  workingSets,
} from './progressMath';
import { parseDateString } from '@/utils/dateUtils';

/** Builds the pages of the monthly recap "story" from session history. Pure. */

export const MONTH_NAMES_LONG = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export const monthKeyOf = (dateKey: string): string => dateKey.slice(0, 7);

export function prevMonthKey(mk: string): string {
  let y = Number(mk.slice(0, 4));
  let m = Number(mk.slice(5, 7)) - 1;
  if (m === 0) {
    y -= 1;
    m = 12;
  }
  return `${y}-${String(m).padStart(2, '0')}`;
}

export const monthName = (mk: string): string => MONTH_NAMES_LONG[Number(mk.slice(5, 7)) - 1];
export const daysInMonth = (mk: string): number =>
  new Date(Number(mk.slice(0, 4)), Number(mk.slice(5, 7)), 0).getDate();

/** In the first week of a month the recap shows the month that just ended (if it had workouts). */
export function defaultRecapMonth(sessions: WorkoutSession[], todayKey: string): string {
  const mk = monthKeyOf(todayKey);
  const prev = prevMonthKey(mk);
  if (
    Number(todayKey.slice(8, 10)) <= 7 &&
    sessions.some(s => !s.deleted && monthKeyOf(s.date) === prev)
  )
    return prev;
  return mk;
}

export interface RecapExercise {
  id: string;
  name: string;
  sets: number;
  volumeKg: number;
  bestKg: number;
}
export interface RecapRecord {
  exerciseId: string;
  name: string;
  weightKg: number;
  reps: number;
}

export type RecapPage =
  | { t: 'empty' }
  | { t: 'hello' }
  | { t: 'count'; trainedDays: string[]; longestRun: number }
  | {
      t: 'time';
      seconds: number;
      prevSeconds: number;
      longest: { name: string; seconds: number } | null;
    }
  | { t: 'vol'; volumeKg: number; prevVolumeKg: number; top: RecapExercise | null }
  | { t: 'peak'; name: string; date: string; volumeKg: number }
  | { t: 'fresh'; names: string[] }
  | { t: 'lift'; list: RecapExercise[] }
  | { t: 'muscle'; muscle: MuscleId; sets: number; dropped: MuscleId | null }
  | { t: 'records'; list: RecapRecord[]; sets: number }
  | { t: 'medals'; list: { id: string; name: string; icon: MedalState['icon'] }[] }
  | { t: 'habit'; weekdays: number[]; avgHour: number }
  | { t: 'share' };

export interface Recap {
  month: string;
  name: string;
  prevName: string;
  count: number;
  prevCount: number;
  volumeKg: number;
  seconds: number;
  pages: RecapPage[];
}

export function buildRecap(
  allSessions: WorkoutSession[],
  mk: string,
  lookup: MuscleLookup,
  medals: MedalState[]
): Recap {
  const all = activeSessions(allSessions);
  const pk = prevMonthKey(mk);
  const ss = all.filter(s => monthKeyOf(s.date) === mk);
  const prev = all.filter(s => monthKeyOf(s.date) === pk);
  const sum = (list: WorkoutSession[], f: (s: WorkoutSession) => number) =>
    list.reduce((n, s) => n + f(s), 0);
  const seconds = sum(ss, s => Number(s.durationSec) || 0);
  const volumeKg = sum(ss, s => Number(s.totalVolumeKg) || 0);
  const out: Recap = {
    month: mk,
    name: monthName(mk),
    prevName: monthName(pk),
    count: ss.length,
    prevCount: prev.length,
    volumeKg,
    seconds,
    pages: [],
  };
  if (!ss.length) {
    out.pages.push({ t: 'empty' });
    return out;
  }

  const days = [...new Set(ss.map(s => s.date))].sort();
  let longestRun = 0;
  let run = 0;
  for (let d = 1; d <= daysInMonth(mk); d++) {
    const k = `${mk}-${String(d).padStart(2, '0')}`;
    if (days.includes(k)) {
      run++;
      longestRun = Math.max(longestRun, run);
    } else run = 0;
  }

  const byEx = new Map<string, RecapExercise>();
  for (const s of ss) {
    for (const e of s.exercises) {
      const w = workingSets(e.sets);
      const cur = byEx.get(e.exerciseId) ?? {
        id: e.exerciseId,
        name: e.name,
        sets: 0,
        volumeKg: 0,
        bestKg: 0,
      };
      cur.sets += w.length;
      for (const x of w) {
        cur.volumeKg += (Number(x.weightKg) || 0) * (Number(x.reps) || 0);
        cur.bestKg = Math.max(cur.bestKg, Number(x.weightKg) || 0);
      }
      byEx.set(e.exerciseId, cur);
    }
  }
  const exList = [...byEx.values()];
  const earlierIds = new Set<string>();
  for (const s of all)
    if (s.date < `${mk}-01`) for (const e of s.exercises) earlierIds.add(e.exerciseId);
  const fresh = exList.filter(e => !earlierIds.has(e.id));

  const musc = setsByMuscle(all, lookup, `${mk}-01`, `${mk}-31`);
  const pm = setsByMuscle(all, lookup, `${pk}-01`, `${pk}-31`);
  const topMuscle = [...ALL_MUSCLES].sort((a, b) => musc[b] - musc[a])[0];
  const dropped = ALL_MUSCLES.find(k => pm[k] >= 4 && !musc[k]) ?? null;

  // Records: per exercise, a best e1RM this month that beats everything logged before it
  const bestBefore = new Map<string, number>();
  const records = new Map<string, RecapRecord & { e: number }>();
  for (const s of all) {
    if (s.date > `${mk}-31`) break;
    const inMonth = monthKeyOf(s.date) === mk;
    for (const ex of s.exercises) {
      if (ex.exerciseType !== 'weight_reps') continue;
      let cur = 0,
        bw = 0,
        br = 0;
      for (const x of workingSets(ex.sets)) {
        const e = calculateE1rm(x.weightKg, x.reps, x.rpe);
        if (e > cur) {
          cur = e;
          bw = Number(x.weightKg) || 0;
          br = Number(x.reps) || 0;
        }
      }
      if (cur <= 0) continue;
      const before = bestBefore.get(ex.exerciseId);
      if (inMonth && before !== undefined && cur > before) {
        records.set(ex.exerciseId, {
          exerciseId: ex.exerciseId,
          name: ex.name,
          weightKg: bw,
          reps: br,
          e: cur,
        });
      }
      bestBefore.set(ex.exerciseId, Math.max(before ?? 0, cur));
    }
  }
  const recordList = [...records.values()].sort((a, b) => b.e - a.e).map(({ e: _e, ...r }) => r);

  const peak = [...ss].sort((a, b) => (b.totalVolumeKg || 0) - (a.totalVolumeKg || 0))[0];
  const longestS = [...ss].sort((a, b) => (b.durationSec || 0) - (a.durationSec || 0))[0];
  const weekdays = [0, 0, 0, 0, 0, 0, 0];
  for (const s of ss) weekdays[(parseDateString(s.date).getDay() + 6) % 7]++;
  const hours = ss.map(s => {
    const d = new Date(s.startedAt);
    return Number.isNaN(d.getTime()) ? 12 : d.getHours() + d.getMinutes() / 60;
  });
  const avgHour = hours.reduce((n, h) => n + h, 0) / hours.length;
  const wonHere = medals.filter(m => m.won && monthKeyOf(m.won) === mk);

  const p = out.pages;
  p.push({ t: 'hello' });
  p.push({ t: 'count', trainedDays: days, longestRun });
  p.push({
    t: 'time',
    seconds,
    prevSeconds: sum(prev, s => Number(s.durationSec) || 0),
    longest: longestS ? { name: longestS.name, seconds: longestS.durationSec } : null,
  });
  if (volumeKg > 0) {
    p.push({
      t: 'vol',
      volumeKg,
      prevVolumeKg: sum(prev, s => Number(s.totalVolumeKg) || 0),
      top: [...exList].sort((a, b) => b.volumeKg - a.volumeKg)[0] ?? null,
    });
  }
  if (ss.length >= 3 && peak)
    p.push({ t: 'peak', name: peak.name, date: peak.date, volumeKg: peak.totalVolumeKg });
  if (earlierIds.size && fresh.length) p.push({ t: 'fresh', names: fresh.map(f => f.name) });
  p.push({ t: 'lift', list: [...exList].sort((a, b) => b.sets - a.sets).slice(0, 5) });
  if (musc[topMuscle] > 0)
    p.push({ t: 'muscle', muscle: topMuscle, sets: Math.round(musc[topMuscle]), dropped });
  p.push({ t: 'records', list: recordList, sets: sum(ss, s => s.completedSets || 0) });
  if (wonHere.length)
    p.push({ t: 'medals', list: wonHere.map(m => ({ id: m.id, name: m.name, icon: m.icon })) });
  p.push({ t: 'habit', weekdays, avgHour });
  p.push({ t: 'share' });
  return out;
}
