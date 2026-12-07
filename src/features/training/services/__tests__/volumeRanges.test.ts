import { WorkoutSession } from '../../types/training.types';
import { axisLabelIndices, buildVolumeRangeBuckets, VOLUME_RANGES } from '../volumeRanges';

const NOW = new Date(2026, 11, 7, 12, 0, 0); // Mon 7 Dec 2026, local

const session = (id: string, d: Date, volumeKg: number): WorkoutSession =>
  ({
    id,
    date: '',
    name: id,
    startedAt: d.toISOString(),
    endedAt: d.toISOString(),
    durationSec: 1800,
    exercises: [],
    totalVolumeKg: volumeKg,
    completedSets: 1,
    estimatedGrossKcal: 0,
    estimatedNetKcal: 0,
    overlapStepsKcal: 0,
    countedKcal: 0,
    prCount: 0,
    updatedAt: d.toISOString(),
  }) as WorkoutSession;

describe('buildVolumeRangeBuckets', () => {
  it('returns the configured bucket count for each range, oldest first', () => {
    const counts = Object.fromEntries(
      VOLUME_RANGES.map(r => [r.id, buildVolumeRangeBuckets([], r.id, NOW).length])
    );
    expect(counts).toEqual({ '1m': 4, '3m': 13, '6m': 6, '1y': 12 });
    const starts = buildVolumeRangeBuckets([], '3m', NOW).map(b => b.startDate);
    expect([...starts].sort()).toEqual(starts);
  });

  it('1Y reaches back about a year and 6M about half a year (not identical to 3M)', () => {
    const y = buildVolumeRangeBuckets([], '1y', NOW);
    const m6 = buildVolumeRangeBuckets([], '6m', NOW);
    const m3 = buildVolumeRangeBuckets([], '3m', NOW);
    expect(y[0].startDate).toBe('2026-01-01');
    expect(m6[0].startDate).toBe('2026-07-01');
    expect(m3[0].startDate).toBe('2026-09-14');
    expect(y[0].startDate < m6[0].startDate && m6[0].startDate < m3[0].startDate).toBe(true);
  });

  it('puts a session from 5 months ago in 6M and 1Y but not in 3M', () => {
    const old = session('old', new Date(2026, 6, 15, 10), 5000);
    const total = (id: '3m' | '6m' | '1y') =>
      buildVolumeRangeBuckets([old], id, NOW).reduce((s, b) => s + b.volumeKg, 0);
    expect(total('3m')).toBe(0);
    expect(total('6m')).toBe(5000);
    expect(total('1y')).toBe(5000);
  });

  it('monthly buckets aggregate sessions and report average sessions per week', () => {
    const history = [
      session('a', new Date(2026, 10, 3, 9), 1000),
      session('b', new Date(2026, 10, 17, 9), 2000),
      session('del', new Date(2026, 10, 18, 9), 9999),
    ];
    history[2].deleted = true;
    const nov = buildVolumeRangeBuckets(history, '6m', NOW).find(b => b.label === 'Nov');
    expect(nov).toMatchObject({ workouts: 2, volumeKg: 3000, startDate: '2026-11-01' });
    expect(nov!.avgPerWeek).toBeCloseTo(2 / (30 / 7), 1);
  });

  it('weekly buckets start on Monday and label with the day and month', () => {
    const b = buildVolumeRangeBuckets([], '1m', NOW);
    expect(b[b.length - 1]).toMatchObject({ startDate: '2026-12-07', label: '7 Dec' });
    expect(b[0].startDate).toBe('2026-11-16');
  });
});

describe('axisLabelIndices', () => {
  it('labels every bar when they fit', () => {
    expect(axisLabelIndices(4, 6)).toEqual([0, 1, 2, 3]);
  });
  it('thins labels but always keeps the last bar', () => {
    const idx = axisLabelIndices(13, 5);
    expect(idx[idx.length - 1]).toBe(12);
    expect(idx.length).toBeLessThanOrEqual(5);
  });
});
