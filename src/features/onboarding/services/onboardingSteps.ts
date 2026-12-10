/**
 * The onboarding flow as data: one ordered table says which steps exist, where each goes next,
 * whether back is allowed, what the header progress shows and what a saved draft records.
 * Navigation, Android back, resume and the header all read it. Pure: no React.
 */
import { isAdult } from '@/services/domain/plan';
import type { OnboardingStep, StepContext } from './onboarding.types';

export interface StepDef {
  id: OnboardingStep;
  /** Whether back (the header arrow and Android back) leaves this step. */
  canGoBack: boolean;
  /** Whether the header shows the progress bar; the amount comes from the projected path. */
  showsProgress: boolean;
  /**
   * The step a saved draft records on entering this one. Null saves nothing: the user is
   * past the account step, so the draft is gone.
   */
  draftStep: OnboardingStep | null;
  /** Steps that run on their own and drop out of the back history once left. */
  transient?: boolean;
  next: (ctx: StepContext) => OnboardingStep | null;
}

export const ONBOARDING_SECTION_COUNT = 4;

/** Whether the target weight and pace questions apply. */
export const asksTargetAndPace = (ctx: StepContext): boolean =>
  (ctx.goal === 'lose_weight' || ctx.goal === 'gain_muscle') &&
  ctx.goalIntent !== 'maintain' &&
  ctx.goalIntent !== 'understand' &&
  isAdult(ctx.age);

/** Target at or above today's weight: no deficit, so pace is meaningless. */
const isLeanTarget = (ctx: StepContext): boolean =>
  ctx.goal === 'lose_weight' &&
  ctx.targetWeightKg !== undefined &&
  ctx.targetWeightKg >= ctx.weightKg;

const to = (step: OnboardingStep) => (): OnboardingStep => step;

export const ONBOARDING_STEPS: readonly StepDef[] = [
  {
    id: 'name',
    canGoBack: true,
    showsProgress: true,
    draftStep: 'name',
    next: to('goal'),
  },
  {
    id: 'goal',
    canGoBack: true,
    showsProgress: true,
    draftStep: 'goal',
    next: to('struggles'),
  },
  {
    id: 'struggles',
    canGoBack: true,
    showsProgress: true,
    draftStep: 'struggles',
    next: to('about_you'),
  },
  {
    id: 'about_you',
    canGoBack: true,
    showsProgress: true,
    draftStep: 'about_you',
    next: to('height'),
  },
  {
    id: 'height',
    canGoBack: true,
    showsProgress: true,
    draftStep: 'height',
    next: to('weight'),
  },
  {
    id: 'weight',
    canGoBack: true,
    showsProgress: true,
    draftStep: 'weight',
    next: ctx => (asksTargetAndPace(ctx) ? 'target_weight' : 'activity'),
  },
  {
    id: 'target_weight',
    canGoBack: true,
    showsProgress: true,
    draftStep: 'target_weight',
    next: to('activity'),
  },
  {
    id: 'activity',
    canGoBack: true,
    showsProgress: true,
    draftStep: 'activity',
    next: ctx => (asksTargetAndPace(ctx) && !isLeanTarget(ctx) ? 'pace' : 'food_style'),
  },
  {
    id: 'pace',
    canGoBack: true,
    showsProgress: true,
    draftStep: 'pace',
    next: to('food_style'),
  },
  {
    id: 'food_style',
    canGoBack: true,
    showsProgress: true,
    draftStep: 'food_style',
    next: to('building_plan'),
  },
  {
    id: 'building_plan',
    canGoBack: false,
    showsProgress: false,
    // Closing the app during the animation resumes at the finished plan.
    draftStep: 'plan',
    transient: true,
    next: to('plan'),
  },
  {
    id: 'plan',
    canGoBack: true,
    showsProgress: true,
    draftStep: 'plan',
    next: to('save_plan'),
  },
  {
    id: 'save_plan',
    canGoBack: true,
    showsProgress: true,
    draftStep: 'save_plan',
    next: to('paywall'),
  },
  {
    id: 'paywall',
    // The account exists by now; going back would show "Create account" again.
    canGoBack: false,
    showsProgress: true,
    draftStep: null,
    next: to('permissions'),
  },
  {
    id: 'permissions',
    canGoBack: true,
    showsProgress: true,
    draftStep: null,
    next: () => null,
  },
];

export const getStep = (id: OnboardingStep): StepDef => {
  const def = ONBOARDING_STEPS.find(s => s.id === id);
  if (!def) throw new Error(`Unknown onboarding step: ${id}`);
  return def;
};

/** Draft values from before the flow changed. */
const LEGACY_STEPS: Record<string, OnboardingStep> = { first_meal: 'save_plan' };

/** A stored draft step as a current step; null when it is not one. */
export const toOnboardingStep = (raw: string | undefined): OnboardingStep | null => {
  if (!raw) return null;
  const mapped = LEGACY_STEPS[raw] ?? raw;
  return ONBOARDING_STEPS.some(s => s.id === mapped) ? (mapped as OnboardingStep) : null;
};

/** The step reached by answering `from`, or null at the end. */
export const nextStep = (from: OnboardingStep, ctx: StepContext): OnboardingStep | null =>
  getStep(from).next(ctx);

/** The back history after moving to `target`: steps that ran on their own are dropped. */
export const historyAfterPush = (
  history: readonly OnboardingStep[],
  target: OnboardingStep
): OnboardingStep[] => [...history.filter(id => !getStep(id).transient), target];

/**
 * The back history of someone resuming at `target`: the steps the answers lead through to it.
 * Falls back to the first step when the answers no longer reach it.
 */
export const historyTo = (target: OnboardingStep, ctx: StepContext): OnboardingStep[] => {
  const path: OnboardingStep[] = [];
  let step: OnboardingStep | null = 'name';
  while (step) {
    if (!getStep(step).transient) path.push(step);
    if (step === target) return path;
    step = nextStep(step, ctx);
  }
  return ['name'];
};

export interface HeaderProgressProps {
  sectionIndex: number;
  totalSections: number;
  sectionProgress: number;
}

/** The steps the answers lead through, in order, without the self-running ones. */
export const projectedPath = (ctx: StepContext): OnboardingStep[] => {
  const path: OnboardingStep[] = [];
  let step: OnboardingStep | null = 'name';
  while (step) {
    if (!getStep(step).transient) path.push(step);
    step = nextStep(step, ctx);
  }
  return path;
};

/**
 * How far through the projected path `id` is, 0 to 1: steps reached over steps in the path, so
 * skipped branches shrink the path instead of making the bar jump, and only the last step is 1.
 * Null where the step is not on the path.
 */
export const pathProgress = (id: OnboardingStep, ctx: StepContext): number | null => {
  const path = projectedPath(ctx);
  const index = path.indexOf(id);
  return index < 0 ? null : (index + 1) / path.length;
};

/** The OnboardingHeader progress props for a step; empty where it shows none. */
export const headerProgressProps = (
  id: OnboardingStep,
  ctx: StepContext
): Partial<HeaderProgressProps> => {
  if (!getStep(id).showsProgress) return {};
  const fraction = pathProgress(id, ctx);
  if (fraction === null) return {};
  // The header draws equal segments; they fill one after another as one continuous bar.
  const filled = fraction * ONBOARDING_SECTION_COUNT;
  const sectionIndex = Math.min(ONBOARDING_SECTION_COUNT - 1, Math.floor(filled - 1e-9));
  return {
    sectionIndex,
    totalSections: ONBOARDING_SECTION_COUNT,
    sectionProgress: Math.min(1, Math.max(0, filled - sectionIndex)),
  };
};
