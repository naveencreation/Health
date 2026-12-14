import { goalTakeaway } from '../goalTakeaway';
import type { SeriesSummary } from '../seriesSummary';

const summary = (over: Partial<SeriesSummary> = {}): SeriesSummary => ({
  avg: 7000,
  diff: -1000,
  hits: 1,
  elapsed: 4,
  logged: 3,
  completeBuckets: 3,
  partialToday: false,
  max: 9000,
  min: 5000,
  ...over,
});

describe('goalTakeaway', () => {
  it('says every logged day reached the goal when all hit', () => {
    expect(goalTakeaway(summary({ hits: 3, avg: 9000 }), 8000, 'steps')).toEqual({
      lead: '3 of 3 days hit your goal.',
      detail: 'Every logged day reached your goal.',
    });
  });

  it('notes an average above the goal when some days missed', () => {
    expect(goalTakeaway(summary({ hits: 2, avg: 8500 }), 8000, 'steps').detail).toBe(
      'Your average is above your goal.'
    );
  });

  it('reports the shortfall otherwise, with the given formatter', () => {
    expect(goalTakeaway(summary(), 8000, 'steps')).toEqual({
      lead: '1 of 3 days hit your goal.',
      detail: 'About 1,000 steps a day short of your goal.',
    });
    expect(goalTakeaway(summary({ avg: 2000 }), 2500, 'L', n => String(n / 1000)).detail).toBe(
      'About 0.5 L a day short of your goal.'
    );
  });

  it('handles singular days, partial today and a missing goal', () => {
    expect(goalTakeaway(summary({ hits: 1, logged: 1, avg: 9000 }), 8000, 'steps').lead).toBe(
      '1 of 1 day hit your goal.'
    );
    expect(goalTakeaway(summary({ partialToday: true }), 8000, 'steps')).toEqual({
      lead: 'So far today.',
      detail: 'Today is still in progress.',
    });
    expect(goalTakeaway(summary(), 0, 'steps')).toEqual({ lead: '3 logged days', detail: '' });
  });
});
