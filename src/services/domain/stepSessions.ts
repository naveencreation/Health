import { StepLogEntry } from '@/types';
import { calculateStepMetrics } from '@/services/domain/stepMetrics';
import { pad2, toDateString } from '@/utils/dateUtils';

/**
 * Step sessions: how a day's steps become rows. Two kinds of row are made here, both with
 * deterministic ids so a row can be found again later (by the UI and by removeStepEntry):
 *   hc_<date>_<hh>      one per local hour of Health Connect records (stored)
 *   synth_<date>_<n>    a total with no records split into 1-4 sessions (derived; the
 *                       reducers also persist them when a sync has only a total)
 */
export const syntheticStepId = (dateStr: string, n: number): string => `synth_${dateStr}_${n}`;

export const isSyntheticStepId = (id: string, dateStr: string): boolean =>
  id.startsWith(`synth_${dateStr}_`);

/**
 * Buckets raw Health Connect records into one StepLogEntry per local hour (max 24 a day):
 * Samsung Health / Google Fit write hundreds of records a day, and a day with more than 200
 * entries is rejected by firestore.rules. Ids are deterministic per date+hour.
 */
export function mapHealthConnectRecordsToStepEntries(records: any[]): StepLogEntry[] {
  if (!records || records.length === 0) return [];

  const buckets = new Map<number, { hourStart: Date; steps: number; minutes: number }>();
  for (const record of records) {
    if (!record || typeof record.count !== 'number' || record.count <= 0) continue;
    const start = new Date(record.startTime ?? Date.now());
    if (isNaN(start.getTime())) continue;
    const hourStart = new Date(start);
    hourStart.setMinutes(0, 0, 0);

    let minutes = Math.max(1, Math.round(record.count / 100));
    const endMs = new Date(record.endTime).getTime();
    if (record.endTime && endMs > start.getTime()) {
      minutes = Math.max(1, Math.round((endMs - start.getTime()) / 60000));
    }

    const key = hourStart.getTime();
    const bucket = buckets.get(key) ?? { hourStart, steps: 0, minutes: 0 };
    bucket.steps += record.count;
    bucket.minutes += minutes;
    buckets.set(key, bucket);
  }

  return [...buckets.values()]
    .sort((a, b) => b.hourStart.getTime() - a.hourStart.getTime()) // newest first
    .map(({ hourStart, steps, minutes }) => {
      const metrics = calculateStepMetrics(steps, Math.min(60, minutes));
      const startTime = hourStart.toISOString();
      return {
        id: `hc_${toDateString(hourStart)}_${pad2(hourStart.getHours())}`,
        steps,
        durationMinutes: metrics.durationMinutes,
        caloriesBurned: metrics.calories,
        distanceKm: metrics.distanceKm,
        loggedAt: startTime,
        startTime,
        endTime: new Date(hourStart.getTime() + 3600000).toISOString(),
        source: 'health_connect' as const,
      };
    });
}

/**
 * Splits a day's step total into 1-4 derived sessions when there are no Health Connect
 * records, so the history table always has rows.
 */
export function synthesizeSessionsFromTotal(totalSteps: number, dateStr: string): StepLogEntry[] {
  if (!totalSteps || totalSteps <= 0) return [];

  // 200 steps or fewer stay one session
  if (totalSteps <= 200) {
    const metrics = calculateStepMetrics(totalSteps);
    return [
      {
        id: syntheticStepId(dateStr, 1),
        steps: totalSteps,
        durationMinutes: metrics.durationMinutes,
        caloriesBurned: metrics.calories,
        distanceKm: metrics.distanceKm,
        loggedAt: new Date(`${dateStr}T10:00:00`).toISOString(),
        source: 'synthetic' as const,
      },
    ];
  }

  // Segment proportions: e.g. 35%, 40%, 25% or 4 segments if larger
  const chunks: number[] = [];
  if (totalSteps <= 1000) {
    const part1 = Math.round(totalSteps * 0.45);
    const part2 = totalSteps - part1;
    chunks.push(part1, part2);
  } else if (totalSteps <= 2500) {
    const part1 = Math.round(totalSteps * 0.35);
    const part2 = Math.round(totalSteps * 0.4);
    const part3 = totalSteps - (part1 + part2);
    chunks.push(part1, part2, part3);
  } else {
    const part1 = Math.round(totalSteps * 0.25);
    const part2 = Math.round(totalSteps * 0.3);
    const part3 = Math.round(totalSteps * 0.25);
    const part4 = totalSteps - (part1 + part2 + part3);
    chunks.push(part1, part2, part3, part4);
  }

  const times = ['08:30:00', '12:45:00', '16:20:00', '19:15:00'];

  return chunks.map((chunkSteps, idx) => {
    const metrics = calculateStepMetrics(chunkSteps);
    const time = times[idx % times.length];
    return {
      id: syntheticStepId(dateStr, idx + 1),
      steps: chunkSteps,
      durationMinutes: metrics.durationMinutes,
      caloriesBurned: metrics.calories,
      distanceKm: metrics.distanceKm,
      loggedAt: new Date(`${dateStr}T${time}`).toISOString(),
      source: 'synthetic' as const,
    };
  });
}
