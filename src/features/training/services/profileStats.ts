import type { WorkoutSession } from '../types/training.types';

export interface YearMonths {
  counts: number[];
  total: number;
  monthsActive: number;
  bestMonth: number;
  volumeKg: number;
}

/** Workouts per month of one year (12 buckets), from the session dates (YYYY-MM-DD). */
export function yearMonths(sessions: WorkoutSession[], year: number): YearMonths {
  const counts = new Array<number>(12).fill(0);
  let volumeKg = 0;
  for (const s of sessions) {
    if (s.deleted || Number(s.date.slice(0, 4)) !== year) continue;
    const m = Number(s.date.slice(5, 7)) - 1;
    if (m >= 0 && m < 12) counts[m] += 1;
    volumeKg += Number(s.totalVolumeKg) || 0;
  }
  const total = counts.reduce((a, b) => a + b, 0);
  const max = Math.max(...counts);
  return {
    counts,
    total,
    monthsActive: counts.filter(Boolean).length,
    bestMonth: max > 0 ? counts.indexOf(max) : -1,
    volumeKg,
  };
}

/** First letter for the avatar, "A" when there is no name. */
export const avatarInitial = (name?: string): string =>
  (name ?? '').trim().charAt(0).toUpperCase() || 'A';
