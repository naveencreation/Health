import { calorieTakeaway } from '../calorieTakeaway';
import type { SeriesSummary } from '../seriesSummary';

const summary = (over: Partial<SeriesSummary>): SeriesSummary => ({
  avg: 2000,
  diff: 0,
  hits: 3,
  elapsed: 4,
  logged: 4,
  completeBuckets: 4,
  partialToday: false,
  max: 2200,
  min: 1800,
  ...over,
});

describe('calorieTakeaway', () => {
  it('says the average is in the zone (edge of the band included)', () => {
    expect(calorieTakeaway(summary({ avg: 2200 }), 2000)).toEqual({
      lead: '3 of 4 days in your zone.',
      detail: 'Your average is in your zone.',
    });
    expect(calorieTakeaway(summary({ avg: 1800 }), 2000).detail).toBe('Your average is in your zone.');
  });

  it('flags a large shortfall as missing meals, rounded to 10', () => {
    expect(calorieTakeaway(summary({ avg: 1303 }), 2000).detail).toBe(
      "You're logging about 700 kcal under your goal, so meals may be missing."
    );
  });

  it('describes a modest shortfall', () => {
    expect(calorieTakeaway(summary({ avg: 1600 }), 2000).detail).toBe(
      'About 400 kcal a day under your goal.'
    );
    // exactly 30% under is still the modest message
    expect(calorieTakeaway(summary({ avg: 1400 }), 2000).detail).toBe(
      'About 600 kcal a day under your goal.'
    );
  });

  it('describes an overshoot', () => {
    expect(calorieTakeaway(summary({ avg: 2504 }), 2000).detail).toBe(
      'About 500 kcal a day over your goal.'
    );
  });

  it('uses singular day', () => {
    expect(calorieTakeaway(summary({ logged: 1, hits: 1 }), 2000).lead).toBe('1 of 1 day in your zone.');
  });

  it('handles today in progress', () => {
    expect(calorieTakeaway(summary({ partialToday: true, logged: 1 }), 2000)).toEqual({
      lead: 'So far today.',
      detail: 'Today is still in progress.',
    });
  });

  it('is safe without a goal', () => {
    expect(calorieTakeaway(summary({ logged: 3 }), 0)).toEqual({ lead: '3 logged days', detail: '' });
    expect(calorieTakeaway(summary({ logged: 1 }), 0).lead).toBe('1 logged day');
  });
});
