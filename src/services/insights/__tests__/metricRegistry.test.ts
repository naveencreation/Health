import { GOAL_RULE, INSIGHT_METRICS, METRICS, formatBucketValue } from '../metricRegistry';
import { CALORIE_ZONE_FRACTION, meetsGoal } from '../seriesSummary';

describe('metric registry', () => {
  it('describes every metric completely', () => {
    expect(Object.keys(METRICS).sort()).toEqual([...INSIGHT_METRICS].sort());
    INSIGHT_METRICS.forEach(id => {
      const m = METRICS[id];
      expect(m.id).toBe(id);
      expect(m.title).toBeTruthy();
      expect(m.noun).toBeTruthy();
      expect(m.color).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(m.empty.message).toBeTruthy();
      expect(m.empty.hint).toBeTruthy();
      expect(m.noValueLabel).toBeTruthy();
      expect(m.formatValue(1234.5, 'kg')).toBeTruthy();
      expect(typeof m.risingIsGood).toBe('boolean');
    });
  });

  it('gives every metric with a daily goal a rule, and weight none', () => {
    expect(METRICS.calories.goalRule).toBe(GOAL_RULE.calories);
    expect(METRICS.steps.goalRule).toBe('floor');
    expect(METRICS.water.goalRule).toBe('floor');
    expect(METRICS.weight.goalRule).toBeNull();
  });

  it('uses distinct chart colours', () => {
    const colours = INSIGHT_METRICS.map(id => METRICS[id].color);
    expect(new Set(colours).size).toBe(colours.length);
  });

  it('formats a bucket value, or says nothing is logged', () => {
    expect(formatBucketValue('calories', 1850)).toBe('1,850 kcal');
    expect(formatBucketValue('steps', 9000)).toBe('9,000 steps');
    expect(formatBucketValue('water', 1500)).toBe('1.5 L');
    expect(formatBucketValue('weight', 79.64, 'lbs')).toBe('79.6 lbs');
    expect(formatBucketValue('calories', 0)).toBe('No meals');
    expect(formatBucketValue('water', null)).toBe('No drinks logged');
    expect(formatBucketValue('weight', null)).toBe('No weigh-in');
  });
});

describe('calorie zone', () => {
  it('is within 10% of the goal', () => {
    expect(CALORIE_ZONE_FRACTION).toBe(0.1);
    expect(meetsGoal(1665, 1850, 'band')).toBe(true);
    expect(meetsGoal(1664, 1850, 'band')).toBe(false);
    expect(meetsGoal(2035, 1850, 'band')).toBe(true);
    expect(meetsGoal(300, 1850, 'band')).toBe(false);
  });

  it('only needs steps and water to reach the goal', () => {
    expect(meetsGoal(8000, 8000, 'floor')).toBe(true);
    expect(meetsGoal(7999, 8000, 'floor')).toBe(false);
  });
});
