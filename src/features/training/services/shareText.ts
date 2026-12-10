import { formatVolume } from './trainingFormat';
import type { WeightUnit } from '@/utils/units';

/** Text for the system share sheet. Built on the phone; nothing is uploaded. */

export type ShareKind = 'streak' | 'muscles' | 'ba';

export interface ShareStats {
  /** Consecutive weeks that met the weekly workout goal */
  streak: number;
  sessions: number;
  volumeKg: number;
  weekSessions: number;
  weekSets: number;
  /** Muscle labels worked in the last 7 days, most first */
  topMuscles: string[];
  /** Before/after: days apart and weight change in kg (null without a pair) */
  ba: { daysApart: number; deltaKg: number | null } | null;
}

export function buildShareText(kind: ShareKind, s: ShareStats, unit: WeightUnit): string {
  if (kind === 'streak') {
    return `Consistency on Nomzo: ${s.streak}-week streak, ${s.sessions} sessions, ${formatVolume(s.volumeKg, unit)} lifted.`;
  }
  if (kind === 'muscles') {
    const worked = s.topMuscles.length
      ? ` Most worked: ${s.topMuscles.slice(0, 3).join(', ')}.`
      : '';
    return `My last 7 days on Nomzo: ${s.weekSessions} sessions, ${s.weekSets} sets.${worked}`;
  }
  if (!s.ba) return 'Before and after on Nomzo.';
  return `${s.ba.daysApart} days apart on Nomzo. Same pose, same spot, same light.`;
}

export function buildRecapShareText(
  name: string,
  count: number,
  seconds: number,
  volumeKg: number,
  unit: WeightUnit
): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.round((seconds % 3600) / 60);
  const time = h ? `${h} h ${m} min` : `${m} min`;
  return `My ${name} on Nomzo: ${count} workout${count === 1 ? '' : 's'}, ${time} under the bar, ${formatVolume(volumeKg, unit)} lifted.`;
}
