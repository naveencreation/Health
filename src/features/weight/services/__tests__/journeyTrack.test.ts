import { buildJourneyTrack } from '../journeyTrack';

const frac = (t: ReturnType<typeof buildJourneyTrack>, k: string) =>
  t.points.find(p => p.key === k)!.fraction;

describe('buildJourneyTrack', () => {
  it('matches the design for a loss past the goal', () => {
    const t = buildJourneyTrack(95, 90, 87);
    expect(frac(t, 'start')).toBe(0);
    expect(frac(t, 'goal')).toBeCloseTo(0.625, 5);
    expect(frac(t, 'latest')).toBe(1);
    expect(t.solidEnd).toBeCloseTo(0.625, 5);
    expect(t.points.map(p => p.anchor)).toEqual(['start', 'middle', 'end']);
  });
  it('ends the solid part at latest when the goal is not reached', () => {
    const t = buildJourneyTrack(95, 80, 90);
    expect(frac(t, 'goal')).toBe(1);
    expect(frac(t, 'latest')).toBeCloseTo(1 / 3, 5);
    expect(t.solidEnd).toBeCloseTo(1 / 3, 5);
  });
  it('reads left to right for a gain', () => {
    const t = buildJourneyTrack(60, 70, 64);
    expect(frac(t, 'start')).toBe(0);
    expect(frac(t, 'goal')).toBe(1);
    expect(t.points.find(p => p.key === 'goal')!.anchor).toBe('end');
  });
  it('handles a missing goal and equal values', () => {
    const t = buildJourneyTrack(80, null, 78);
    expect(t.points.map(p => p.key)).toEqual(['start', 'latest']);
    expect(t.solidEnd).toBe(1);
    const e = buildJourneyTrack(80, 0, 80);
    expect(e.points.map(p => p.fraction)).toEqual([0, 1]);
    const all = buildJourneyTrack(80, 80, 80);
    expect(all.points.map(p => p.fraction)).toEqual([0, 0.5, 1]);
  });
});
