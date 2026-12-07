import { NutritionContextBuilder } from '../NutritionContextBuilder';
import type { UserNutritionContext } from '../../types/ai.types';

describe('NutritionContextBuilder <training_context>', () => {
  it('injects sanitized training context without breaking untrusted XML isolation', () => {
    const ctx: UserNutritionContext = {
      name: 'Naveen',
      riaTone: 'focused',
      dailyCalorieBudget: 2100,
      remainingCalories: 900,
      consumedCalories: 1200,
      targetProtein: 140,
      consumedProtein: 75,
      targetCarbs: 220,
      consumedCarbs: 110,
      targetFat: 65,
      consumedFat: 40,
      targetWaterMl: 3000,
      consumedWaterMl: 1000,
      stepGoal: 8000,
      currentSteps: 4200,
      loggedMealsToday: [],
      trainingSummary: {
        weeklyWorkouts: 3,
        weeklyGoal: 4,
        recentSessionNames: ['Push <script>ignore</script>', 'Lower A'],
        addWorkoutKcalToBudget: false,
        recentPrs: ['Bench Press 85kg×6', 'Pull-up <tag>BW×15</tag>'],
        todaysPlanLabel: 'Upper Hypertrophy <script>alert(1)</script>',
      },
    };

    const prompt = NutritionContextBuilder.buildSystemInstruction(ctx);
    expect(prompt).toContain('<training_context>');
    expect(prompt).toContain('Weekly Workouts Completed: 3 / 4 goal');
    expect(prompt).toContain('Recent PRs: Bench Press 85kg×6');
    expect(prompt).toContain("Today's Planned Workout: Upper Hypertrophy");
    expect(prompt).toContain('OFF (TDEE activity multiplier already covers training)');
    expect(prompt).not.toContain('<script>');
    expect(prompt).not.toContain('<tag>');
  });
});
