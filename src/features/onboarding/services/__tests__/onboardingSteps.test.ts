import {
  ONBOARDING_STEPS,
  getStep,
  headerProgressProps,
  historyAfterPush,
  historyTo,
  nextStep,
  toOnboardingStep,
} from '../onboardingSteps';
import type { StepContext } from '../onboarding.types';

const loseWeight: StepContext = {
  goal: 'lose_weight',
  goalIntent: 'lose',
  age: 30,
  weightKg: 80,
  targetWeightKg: 70,
};

const walk = (ctx: StepContext) => {
  const path = ['name'] as ReturnType<typeof getStep>['id'][];
  let step = nextStep('name', ctx);
  while (step) {
    path.push(step);
    step = nextStep(step, ctx);
  }
  return path;
};

describe('onboarding step table', () => {
  it('keeps the full order for someone losing weight', () => {
    expect(walk(loseWeight)).toEqual([
      'name',
      'goal',
      'struggles',
      'about_you',
      'height',
      'weight',
      'target_weight',
      'activity',
      'pace',
      'food_style',
      'building_plan',
      'plan',
      'save_plan',
      'paywall',
      'permissions',
    ]);
  });

  it.each([
    ['maintain goal', { ...loseWeight, goal: 'maintain' as const }],
    ['maintain intent', { ...loseWeight, goalIntent: 'maintain' as const }],
    ['understand intent', { ...loseWeight, goalIntent: 'understand' as const }],
    ['a teen', { ...loseWeight, age: 16 }],
  ])('skips target weight and pace for %s', (_label, ctx) => {
    const path = walk(ctx);
    expect(path).not.toContain('target_weight');
    expect(path).not.toContain('pace');
    expect(nextStep('weight', ctx)).toBe('activity');
    expect(nextStep('activity', ctx)).toBe('food_style');
  });

  it('skips pace when the target is at or above the current weight', () => {
    const lean = { ...loseWeight, targetWeightKg: 80 };
    expect(nextStep('activity', lean)).toBe('food_style');
    expect(nextStep('activity', { ...lean, goal: 'gain_muscle' })).toBe('pace');
  });

  it('shows header progress only where the screens have it', () => {
    expect(headerProgressProps('name')).toEqual({
      sectionIndex: 0,
      totalSections: 4,
      sectionProgress: 0.2,
    });
    expect(headerProgressProps('pace')).toMatchObject({ sectionIndex: 2, sectionProgress: 0.5 });
    expect(headerProgressProps('permissions')).toMatchObject({
      sectionIndex: 3,
      sectionProgress: 1,
    });
    expect(headerProgressProps('building_plan')).toEqual({});
    expect(headerProgressProps('plan')).toEqual({});
  });

  it('blocks back only during the building animation', () => {
    expect(ONBOARDING_STEPS.filter(s => !s.canGoBack).map(s => s.id)).toEqual(['building_plan']);
  });

  it('saves a draft up to the account step and none after it', () => {
    expect(getStep('building_plan').draftStep).toBe('plan');
    expect(getStep('save_plan').draftStep).toBe('save_plan');
    expect(getStep('paywall').draftStep).toBeNull();
    expect(getStep('permissions').draftStep).toBeNull();
  });

  it('drops the building animation from the back history', () => {
    const history = historyAfterPush(['name', 'food_style', 'building_plan'], 'plan');
    expect(history).toEqual(['name', 'food_style', 'plan']);
    expect(historyAfterPush(['name'], 'goal')).toEqual(['name', 'goal']);
  });

  it('rebuilds the history of a resumed draft from the answers', () => {
    expect(historyTo('activity', loseWeight)).toEqual([
      'name',
      'goal',
      'struggles',
      'about_you',
      'height',
      'weight',
      'target_weight',
      'activity',
    ]);
    expect(historyTo('save_plan', { ...loseWeight, age: 15 })).toEqual([
      'name',
      'goal',
      'struggles',
      'about_you',
      'height',
      'weight',
      'activity',
      'food_style',
      'plan',
      'save_plan',
    ]);
  });

  it('falls back to the first step when the answers no longer reach the draft step', () => {
    expect(historyTo('pace', { ...loseWeight, goal: 'maintain' })).toEqual(['name']);
  });

  it('reads stored steps, including the removed first_meal step', () => {
    expect(toOnboardingStep('height')).toBe('height');
    expect(toOnboardingStep('first_meal')).toBe('save_plan');
    expect(toOnboardingStep('s2')).toBeNull();
    expect(toOnboardingStep(undefined)).toBeNull();
  });
});
