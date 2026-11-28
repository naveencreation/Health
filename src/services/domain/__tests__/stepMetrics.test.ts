import {
  KCAL_PER_STEP,
  KM_PER_STEP,
  STEPS_PER_MIN,
  calculateStepMetrics,
  dayBurnKcal,
  stepActiveMinutes,
} from '../stepMetrics';

describe('stepMetrics', () => {
  it('derives calories, distance and duration from steps', () => {
    expect(calculateStepMetrics(5000)).toEqual({
      calories: Math.round(5000 * KCAL_PER_STEP),
      distanceKm: Math.round(5000 * KM_PER_STEP * 10) / 10,
      durationMinutes: 5000 / STEPS_PER_MIN,
    });
  });

  it('honours an explicit duration and keeps a 1 minute floor', () => {
    expect(calculateStepMetrics(5000, 30).durationMinutes).toBe(30);
    expect(calculateStepMetrics(10).durationMinutes).toBe(1);
    expect(stepActiveMinutes(0)).toBe(0);
  });

  it('adds workouts and step burn for a day', () => {
    expect(dayBurnKcal(null)).toBe(0);
    expect(
      dayBurnKcal({
        steps: 1000,
        activities: [{ caloriesBurned: 100 }, { caloriesBurned: 50 }] as any,
      })
    ).toBe(190);
  });
});
