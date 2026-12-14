import { buildPartialReflection } from '../periodReflection';

describe('buildPartialReflection', () => {
  it("names the habit logged every day and the habits that are thin (the design's copy)", () => {
    const r = buildPartialReflection({
      elapsed: 7,
      loggedDays: { steps: 7, calories: 3, water: 2 },
    });
    expect(r.headline).toBe('Every entry adds a little clarity.');
    expect(r.body).toBe(
      "You've recorded movement every day. More food and water entries will help complete the picture."
    );
    expect(r.coach).toEqual({
      headline: 'Start with what you know.',
      body: 'Explore your recorded movement and find a small way to make logging easier.',
    });
  });

  it('picks the best-logged habit and only lists the weak others', () => {
    const r = buildPartialReflection({
      elapsed: 10,
      loggedDays: { steps: 2, calories: 5, water: 6 },
    });
    expect(r.body).toBe(
      "You've recorded your water on most days. More movement entries will help complete the picture."
    );
    expect(r.coach.body).toContain('recorded hydration');
  });

  it('says how many days when even the best habit is thin', () => {
    const r = buildPartialReflection({
      elapsed: 7,
      loggedDays: { steps: 1, calories: 2, water: 0 },
    });
    expect(r.body).toBe(
      "You've recorded your food on 2 of 7 days. More water and movement entries will help complete the picture."
    );
    expect(r.coach.body).toContain('recorded meals');
  });

  it('falls back to a generic line when no daily habit was logged', () => {
    const r = buildPartialReflection({
      elapsed: 7,
      loggedDays: { steps: 0, calories: 0, water: 0 },
    });
    expect(r.body).toBe('A few more entries will help complete the picture.');
    expect(r.coach.body).toBe(
      'Explore your recorded habits and find a small way to make logging easier.'
    );
  });
});
