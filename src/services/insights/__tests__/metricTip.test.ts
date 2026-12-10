import { buildMetricTip } from '../metricTip';

const week = (vals: number[]) =>
  vals.map((value, i) => ({ dateStr: `2026-11-${String(16 + i).padStart(2, '0')}`, value }));

describe('buildMetricTip', () => {
  it('hides when there is no data', () => {
    expect(buildMetricTip({ metric: 'steps', avg: null, goal: 8000 })).toBeNull();
    expect(buildMetricTip({ metric: 'water', avg: 0, goal: 2500 })).toBeNull();
  });

  it('calls out a weekend drop in steps', () => {
    const tip = buildMetricTip({
      metric: 'steps',
      avg: 7000,
      goal: 8000,
      dayValues: week([8000, 8000, 8000, 8000, 8000, 4000, 4000]),
    });
    expect(tip).toContain('weekends drop to ~4k');
  });

  it('falls back to average versus goal without a pattern', () => {
    const tip = buildMetricTip({
      metric: 'steps',
      avg: 9000,
      goal: 8000,
      dayValues: week([9000, 9000, 9000, 9000, 9000, 9000, 9000]),
    });
    expect(tip).toContain('past your 8,000 goal');
  });

  it('reports steps so far today instead of an average when only today is logged', () => {
    expect(buildMetricTip({ metric: 'steps', avg: 3200, goal: 8000, partialToday: true })).toBe(
      '3,200 steps so far today. Your goal is 8,000.'
    );
  });

  it('describes calories in and out of the zone', () => {
    expect(buildMetricTip({ metric: 'calories', avg: 2100, goal: 2200 })).toContain(
      'right in your zone'
    );
    expect(buildMetricTip({ metric: 'calories', avg: 1500, goal: 2200 })).toContain('700 below');
  });

  it('describes water against the goal', () => {
    expect(buildMetricTip({ metric: 'water', avg: 2100, goal: 2500 })).toContain('2.1 L');
  });

  it('uses the distance to goal for weight, and hides without a target', () => {
    expect(
      buildMetricTip({ metric: 'weight', avg: 72, goal: null, weightUnit: 'kg', weightToGoal: 4.2 })
    ).toContain('4.2 kg from your goal');
    expect(
      buildMetricTip({ metric: 'weight', avg: 72, goal: null, weightToGoal: null })
    ).toBeNull();
  });

  describe('water gap', () => {
    it('says "a glass more" only when the gap is one glass or less', () => {
      const tip = buildMetricTip({ metric: 'water', avg: 2300, goal: 2500 })!;
      expect(tip).toContain('A glass more each day');
      expect(buildMetricTip({ metric: 'water', avg: 2250, goal: 2500 })).toContain('A glass more');
    });

    it('spells out the gap in glasses and litres when it is bigger', () => {
      const tip = buildMetricTip({ metric: 'water', avg: 300, goal: 3300 })!;
      expect(tip).toContain('About 12 glasses (3 L) more a day');
      expect(tip).not.toContain('A glass more');
    });
  });

  it('does not judge an unfinished day against the goal', () => {
    expect(buildMetricTip({ metric: 'calories', avg: 550, goal: 1882, partialToday: true })).toBe(
      'You have logged 550 kcal so far today. Check back tonight for the full picture.'
    );
    expect(buildMetricTip({ metric: 'water', avg: 300, goal: 3300, partialToday: true })).toContain(
      'so far today'
    );
  });
});
