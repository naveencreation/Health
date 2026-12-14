import { buildWeekVerdict } from '../weekVerdict';
import { SeriesSummary } from '../seriesSummary';

const summary = (
  hits: number,
  logged: number,
  over: Partial<SeriesSummary> = {}
): SeriesSummary => ({
  avg: 1800,
  diff: 0,
  hits,
  elapsed: logged,
  logged,
  completeBuckets: logged,
  partialToday: false,
  max: 2000,
  min: 1500,
  ...over,
});

describe('buildWeekVerdict', () => {
  it('invites a first log when no meals are logged', () => {
    expect(buildWeekVerdict({ calorie: null })).toEqual({
      eyebrow: 'THIS WEEK',
      headline: 'Your week starts here',
      body: "Log a meal and I'll track your zone.",
      mood: 'none',
    });
  });

  it('scores logged days only and cheers a perfect run', () => {
    const v = buildWeekVerdict({ calorie: summary(3, 3) });
    expect(v.headline).toBe('In your zone\n3 of 3 days');
    expect(v.body).toBe('Every completed logged day on target!');
    expect(v.mood).toBe('cheer');
  });

  it('encourages a steady rhythm at half or more, with the mascot', () => {
    const v = buildWeekVerdict({ calorie: summary(2, 4) });
    expect(v.body).toBe('Nice rhythm! Keep it going.');
    expect(v.mood).toBe('cheer');
  });

  it('stays gentle and hides the mascot on a poor result', () => {
    const v = buildWeekVerdict({ calorie: summary(0, 4) });
    expect(v.headline).toBe('In your zone\n0 of 4 days');
    expect(v.body).toBe('Based on logged meals. Missing meals can change this picture.');
    expect(v.mood).toBe('none');
  });

  it('asks for logging instead of a score when under half of the days are logged', () => {
    const v = buildWeekVerdict({ calorie: summary(0, 1, { completeBuckets: 4 }) });
    expect(v.headline).toBe('1 completed day logged');
    expect(v.mood).toBe('none');
    expect(v.headline).not.toMatch(/zone/);
  });

  it('asks for logging when only today is logged', () => {
    const v = buildWeekVerdict({
      calorie: summary(0, 1, { partialToday: true, completeBuckets: 0 }),
    });
    expect(v.headline).toBe('Today in progress');
  });

  it('does not tell users to add more days to a historical week', () => {
    const v = buildWeekVerdict({ calorie: summary(0, 1, { completeBuckets: 7 }), currentWeek: false });
    expect(v.body).toBe('Log at least half the days in a week to see how often you landed in your zone.');
  });
});
