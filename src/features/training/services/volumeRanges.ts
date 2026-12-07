import { SHORT_MONTHS, toDateString } from '@/utils/dateUtils';
import { WorkoutSession } from '../types/training.types';

/**
 * Time-range bucketing for the Strength progress charts.
 * 1M and 3M show weekly bars; 6M and 1Y roll up to calendar months so the chart always spans
 * the whole selected range (a fixed bar cap used to make 6M and 1Y look identical to 3M).
 */

export type VolumeRangeId = '1m' | '3m' | '6m' | '1y';
export type VolumeGranularity = 'week' | 'month';

export interface VolumeRangeConfig {
  id: VolumeRangeId;
  label: string;
  title: string;
  granularity: VolumeGranularity;
  /** How many buckets the range covers, current (possibly partial) bucket included. */
  count: number;
}

export const VOLUME_RANGES: VolumeRangeConfig[] = [
  { id: '1m', label: '1M', title: 'Volume, last month', granularity: 'week', count: 4 },
  { id: '3m', label: '3M', title: 'Volume, last 3 months', granularity: 'week', count: 13 },
  { id: '6m', label: '6M', title: 'Volume, last 6 months', granularity: 'month', count: 6 },
  { id: '1y', label: '1Y', title: 'Volume, last year', granularity: 'month', count: 12 },
];

export interface VolumeBucket {
  /** Local YYYY-MM-DD of the first day of the bucket. */
  startDate: string;
  /** Short axis label: "24 Nov" for weeks, "Dec" for months. */
  label: string;
  workouts: number;
  volumeKg: number;
  /** Average sessions per week inside the bucket (the unit the weekly goal is set in). */
  avgPerWeek: number;
}

const DAY_MS = 86400000;

function mondayOf(d: Date): Date {
  const out = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  out.setDate(out.getDate() - ((out.getDay() + 6) % 7));
  return out;
}

/** Whole-range buckets, oldest first, ending at the bucket that contains `now`. */
export function buildVolumeRangeBuckets(
  history: WorkoutSession[],
  rangeId: VolumeRangeId,
  now: Date = new Date()
): VolumeBucket[] {
  const cfg = VOLUME_RANGES.find(r => r.id === rangeId) ?? VOLUME_RANGES[1];
  const edges: { start: Date; end: Date }[] = [];

  if (cfg.granularity === 'week') {
    const thisMonday = mondayOf(now);
    for (let i = cfg.count - 1; i >= 0; i--) {
      const start = new Date(thisMonday);
      start.setDate(start.getDate() - i * 7);
      const end = new Date(start);
      end.setDate(end.getDate() + 7);
      edges.push({ start, end });
    }
  } else {
    for (let i = cfg.count - 1; i >= 0; i--) {
      edges.push({
        start: new Date(now.getFullYear(), now.getMonth() - i, 1),
        end: new Date(now.getFullYear(), now.getMonth() - i + 1, 1),
      });
    }
  }

  const nowEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime();
  return edges.map(({ start, end }) => {
    let workouts = 0;
    let volume = 0;
    for (const s of history) {
      if (s.deleted) continue;
      const t = Date.parse(s.startedAt);
      if (t >= start.getTime() && t < end.getTime()) {
        workouts += 1;
        volume += Number(s.totalVolumeKg) || 0;
      }
    }
    // A partial current bucket is averaged over the days that have actually elapsed
    const spanDays = Math.max(7, (Math.min(end.getTime(), nowEnd) - start.getTime()) / DAY_MS);
    return {
      startDate: toDateString(start),
      label:
        cfg.granularity === 'week'
          ? `${start.getDate()} ${SHORT_MONTHS[start.getMonth()]}`
          : SHORT_MONTHS[start.getMonth()],
      workouts,
      volumeKg: Math.round(volume),
      avgPerWeek: Math.round((workouts / (spanDays / 7)) * 10) / 10,
    };
  });
}

/** Indices of bars that get an axis label so labels never collide (always includes the last). */
export function axisLabelIndices(count: number, maxLabels: number): number[] {
  if (count <= 0) return [];
  if (count <= maxLabels) return Array.from({ length: count }, (_, i) => i);
  const stride = Math.ceil(count / maxLabels);
  const out: number[] = [];
  for (let i = count - 1; i >= 0; i -= stride) out.unshift(i);
  return out;
}
