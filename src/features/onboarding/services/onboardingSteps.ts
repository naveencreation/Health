/**
 * The onboarding flow as data: one ordered table says which steps exist, where each goes next,
 * whether back is allowed, what the header progress shows and what a saved draft records.
 * Navigation, Android back, resume and the header all read it. Pure: no React.
 */
import { isAdult } from '@/services/domain/plan';
import type { OnboardingStep, StepContext } from './onboarding.types';

export interface StepProgress {
  /** 0-indexed section of the header. */
  section: number;
  /** Position within the section, 0 to 1. */
  fraction: number;
}

export interface StepDef {
  id: OnboardingStep;
  /** Whether back (the header arrow and Android back) leaves this step. */
  canGoBack: boolean;
  /** Header progress; null where the screen shows none. */
  progress: StepProgress | null;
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
    progress: { section: 0, fraction: 0.2 },
    draftStep: 'name',
    next: to('goal'),
  },
  {
    id: 'goal',
    canGoBack: true,
    progress: { section: 0, fraction: 0.4 },
    draftStep: 'goal',
    next: to('struggles'),
  },
  {
    id: 'struggles',
    canGoBack: true,
    progress: { section: 0, fraction: 0.6 },
    draftStep: 'struggles',
    next: to('about_you'),
  },
  {
    id: 'about_you',
    canGoBack: true,
    progress: { section: 0, fraction: 0.8 },
    draftStep: 'about_you',
    next: to('height'),
  },
  {
    id: 'height',
    canGoBack: true,
    progress: { section: 1, fraction: 0.25 },
    draftStep: 'height',
    next: to('weight'),
  },
  {
    id: 'weight',
    canGoBack: true,
    progress: { section: 1, fraction: 0.5 },
    draftStep: 'weight',
    next: ctx => (asksTargetAndPace(ctx) ? 'target_weight' : 'activity'),
  },
  {
    id: 'target_weight',
    canGoBack: true,
    progress: { section: 1, fraction: 0.75 },
    draftStep: 'target_weight',
    next: to('activity'),
  },
  {
    id: 'activity',
    canGoBack: true,
    progress: { section: 1, fraction: 1 },
    draftStep: 'activity',
    next: ctx => (asksTargetAndPace(ctx) && !isLeanTarget(ctx) ? 'pace' : 'food_style'),
  },
  {
    id: 'pace',
    canGoBack: true,
    progress: { section: 2, fraction: 0.5 },
    draftStep: 'pace',
    next: to('food_style'),
  },
  {
    id: 'food_style',
    canGoBack: true,
    progress: { section: 2, fraction: 1 },
    draftStep: 'food_style',
    next: to('building_plan'),
  },
  {
    id: 'building_plan',
    canGoBack: false,
    progress: null,
    // Closing the app during the animation resumes at the finished plan.
    draftStep: 'plan',
    transient: true,
    next: to('plan'),
  },
  {
    id: 'plan',
    canGoBack: true,
    progress: null,
    draftStep: 'plan',
    next: to('save_plan'),
  },
  {
    id: 'save_plan',
    canGoBack: true,
    progress: { section: 3, fraction: 1 },
    draftStep: 'save_plan',
    next: to('paywall'),
  },
  {
    id: 'paywall',
    canGoBack: true,
    progress: { section: 3, fraction: 1 },
    draftStep: null,
    next: to('permissions'),
  },
  {
    id: 'permissions',
    canGoBack: true,
    progress: { section: 3, fraction: 1 },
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

/** The OnboardingHeader progress props for a step; empty where it shows none. */
export const headerProgressProps = (id: OnboardingStep): Partial<HeaderProgressProps> => {
  const { progress } = getStep(id);
  return progress
    ? {
        sectionIndex: progress.section,
        totalSections: ONBOARDING_SECTION_COUNT,
        sectionProgress: progress.fraction,
      }
    : {};
};
