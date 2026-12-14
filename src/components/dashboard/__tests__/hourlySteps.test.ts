import type { StepLogEntry } from '@/types';
import { buildHourlySteps, hourLabel } from '../hourlySteps';

// Local-time ISO strings so the hour is the same in every time zone
const at = (hour: number, minute = 0): string => new Date(2026, 9, 1, hour, minute).toISOString();

const entry = (over: Partial<StepLogEntry> & { steps: number }): StepLogEntry => ({
  id: `e_${over.steps}_${over.startTime ?? over.loggedAt ?? ''}`,
  durationMinutes: 10,
  caloriesBurned: 5,
  distanceKm: 0.5,
  loggedAt: at(9),
  ...over,
});

describe('buildHourlySteps', () => {
  it('uses the design span of 15 bars from 6 AM and scales to the busiest hour', () => {
    const r = buildHourlySteps([
      entry({ steps: 1000, startTime: at(8), loggedAt: at(23) }),
      entry({ steps: 500, startTime: at(8, 30), loggedAt: at(23) }),
      entry({ steps: 600, startTime: at(17) }),
    ]);
    expect(r).not.toBeNull();
    expect(r!.startHour).toBe(6);
    expect(r!.heights).toHaveLength(15);
    expect(r!.heights[2]).toBe(1); // 8 AM, the peak
    expect(r!.heights[11]).toBeCloseTo(0.4); // 5 PM
    expect(r!.heights[0]).toBe(0);
    expect(r!.peakHour).toBe(8);
  });

  it('marks hours at or above half the peak as busy', () => {
    const r = buildHourlySteps([
      entry({ steps: 1000, startTime: at(9) }),
      entry({ steps: 500, startTime: at(12) }),
      entry({ steps: 499, startTime: at(15) }),
    ])!;
    expect(r.busy[3]).toBe(true);
    expect(r.busy[6]).toBe(true);
    expect(r.busy[9]).toBe(false);
    expect(r.busy[0]).toBe(false);
  });

  it('still draws when the entries add up to more than the day total (overlapping records)', () => {
    // No day total is passed: overlapping Health Connect records must not hide the graph
    const r = buildHourlySteps([
      entry({ steps: 900, startTime: at(10), source: 'health_connect' }),
      entry({ steps: 868, startTime: at(10, 20), source: 'health_connect' }),
    ]);
    expect(r).not.toBeNull();
    expect(r!.peakHour).toBe(10);
  });

  it('falls back to loggedAt when there is no startTime', () => {
    const r = buildHourlySteps([entry({ steps: 400, loggedAt: at(14, 59) })])!;
    expect(r.peakHour).toBe(14);
  });

  it('widens the span only when timed data falls outside 6 AM to 8 PM', () => {
    const r = buildHourlySteps([
      entry({ steps: 100, startTime: at(4) }),
      entry({ steps: 300, startTime: at(22) }),
    ])!;
    expect(r.startHour).toBe(4);
    expect(r.heights).toHaveLength(19); // 4 AM to 10 PM
    expect(r.peakHour).toBe(22);
  });

  it('hides the bars when there are no timed entries', () => {
    expect(buildHourlySteps(undefined)).toBeNull();
    expect(buildHourlySteps([])).toBeNull();
    expect(buildHourlySteps([entry({ steps: 100, loggedAt: 'not a date' })])).toBeNull();
    expect(buildHourlySteps([entry({ steps: 0, startTime: at(9) })])).toBeNull();
  });

  it('ignores manual and estimated entries, which have no real time', () => {
    expect(buildHourlySteps([entry({ steps: 300, source: 'manual' })])).toBeNull();
    expect(buildHourlySteps([entry({ steps: 300, source: 'synthetic' })])).toBeNull();
    const r = buildHourlySteps([
      entry({ steps: 300, source: 'manual' }),
      entry({ steps: 200, startTime: at(7), source: 'health_connect' }),
    ])!;
    expect(r.peakHour).toBe(7);
  });
});

describe('hourLabel', () => {
  it('formats 12-hour labels', () => {
    expect([0, 6, 12, 13, 18, 23].map(hourLabel)).toEqual([
      '12 AM',
      '6 AM',
      '12 PM',
      '1 PM',
      '6 PM',
      '11 PM',
    ]);
  });
});
