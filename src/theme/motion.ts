import {
  Easing,
  FadeIn,
  FadeOut,
  LinearTransition,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

/**
 * Motion tokens: durations (ms) and easing curves.
 *
 * Principles:
 * - Calm: No animation for the sake of animation
 * - Immediate: Feedback acknowledges touch at 0ms
 * - Physical: Restrained scale (0.985), small distance travel
 * - Predictable: Standardized durations, easings, and reduced-motion fallbacks
 */

export const MotionDurations = {
  /** Immediate touch acknowledgement, press release, micro-toggles (~100ms) */
  instant: 100,

  /** Popover appearance, chip selection, micro-fades (~140ms) */
  micro: 140,

  /** Standard state transitions, toasts, chart toggles, tab indicators (~180ms) */
  standard: 180,

  /** Accordion expand/collapse, chevron rotation, dialog dismissals (~200–220ms) */
  emphasized: 200,

  /** Check-ring stroke fill (TickRing) (~220ms) */
  ring: 220,

  /** Headline line fade-up (HeadlineReveal) (~240ms) */
  reveal: 240,

  /** Sub-screen horizontal slide-in (~250ms) */
  screen: 250,

  /** Bottom-sheet presentation, modal slide-in, splash dismiss (~280ms) */
  sheet: 280,

  /** Digit roll when a value changes (NumberRoll) */
  roll: 360,

  /** Count-up from 0 on first view (CountUp) */
  count: 700,

  /** Ring and bar fill to a new value (ProgressFill / ProgressRing) */
  fill: 600,

  /** Chart line or bar draw on first view */
  draw: 500,

  /** Bar chart grow on first view */
  grow: 400,

  /** One half of a flame scale bump (StreakFlame) (~150ms) */
  bump: 150,

  /** Confetti and big reveal */
  celebrate: 900,

  /** Hold-to-confirm fill */
  hold: 650,

  /** Delay between items of a staggered entrance (StaggerIn) */
  stagger: 40,

  /** Delay between headline lines (HeadlineReveal) */
  staggerLine: 60,

  /** One leg of the 4-leg error shake (useShake) */
  shakeLeg: 35,

  /** One leg of a looping shimmer or breathing pulse (Skeleton) */
  pulse: 900,

  /** One leg of the bouncing-dots loader */
  loader: 320,

  /** Countdown number pop (Countdown) */
  countdownPop: 300,

  /** One sweep of a scanning line */
  scan: 1800,

  /** Popover appearance (alias of micro) */
  popover: 140,
} as const;

/** Press feedback scale: small controls (steppers, ticks, chips, icon buttons) vs cards / large buttons */
export const PressScale = {
  small: 0.97,
  large: 0.985,
} as const;

/** Opacity used under reduced motion in place of the press scale */
export const PressedOpacity = 0.7;

const linearFallback = (t: number): number => {
  'worklet';
  return t;
};
const rawEasing: any = Easing;

export const MotionCurves = {
  /** Standard entering and settling curve (swift start, smooth deceleration) */
  easeOut:
    rawEasing?.out && rawEasing?.cubic
      ? (rawEasing.out(rawEasing.cubic) as (t: number) => number)
      : linearFallback,

  /** Standard state transition and layout reflow curve */
  easeInOut:
    rawEasing?.inOut && rawEasing?.cubic
      ? (rawEasing.inOut(rawEasing.cubic) as (t: number) => number)
      : linearFallback,

  /** Standard exit and dismissal curve */
  easeIn:
    rawEasing?.in && rawEasing?.cubic
      ? (rawEasing.in(rawEasing.cubic) as (t: number) => number)
      : linearFallback,

  /** Accordion expansion curve (natural expansion deceleration without bounce) */
  accordion: rawEasing?.bezier
    ? (rawEasing.bezier(0.25, 0.1, 0.25, 1) as (t: number) => number)
    : linearFallback,

  /** Swift launch with silky deceleration */
  decelerate: rawEasing?.bezier
    ? (rawEasing.bezier(0.16, 1, 0.3, 1) as (t: number) => number)
    : linearFallback,
} as const;

type Duration = number;

/** Applies `duration` and `easing` when the builder supports them (Jest's Reanimated mock does not). */
function tune<T>(base: T, duration: Duration, easing: (t: number) => number, delay?: number): T {
  let b: any = base;
  if (b && typeof b.duration === 'function') b = b.duration(duration);
  if (b && typeof b.easing === 'function') b = b.easing(easing);
  if (delay && b && typeof b.delay === 'function') b = b.delay(delay);
  return b as T;
}

const RISE_PX = 12;

/**
 * Reanimated layout-animation presets. Every preset carries a token duration and easing, so call
 * sites never pick their own. The custom ones are worklets applied before the first painted frame.
 */
export const Enter = {
  /** Opacity 0 to 1 */
  fade: (duration: Duration = MotionDurations.standard, delay = 0) =>
    tune(FadeIn, duration, MotionCurves.easeOut, delay),
  /** Fade in while rising 12 px */
  rise: (duration: Duration = MotionDurations.standard, delay = 0) => {
    const easing = MotionCurves.decelerate;
    return () => {
      'worklet';
      return {
        initialValues: { opacity: 0, transform: [{ translateY: RISE_PX }] },
        animations: {
          opacity: withDelay(delay, withTiming(1, { duration, easing })),
          transform: [{ translateY: withDelay(delay, withTiming(0, { duration, easing })) }],
        },
      };
    };
  },
  /** Fade in while scaling down from 1.2 (number pops) */
  pop: (duration: Duration = MotionDurations.countdownPop) => {
    const easing = MotionCurves.decelerate;
    return () => {
      'worklet';
      return {
        initialValues: { opacity: 0, transform: [{ scale: 1.2 }] },
        animations: {
          opacity: withTiming(1, { duration, easing }),
          transform: [{ scale: withTiming(1, { duration, easing }) }],
        },
      };
    };
  },
};

export const Exit = {
  /** Opacity 1 to 0 */
  fade: (duration: Duration = MotionDurations.micro) =>
    tune(FadeOut, duration, MotionCurves.easeIn),
  /** Fade out while sinking 12 px */
  sink: (duration: Duration = MotionDurations.standard) => {
    const easing = MotionCurves.easeIn;
    return () => {
      'worklet';
      return {
        initialValues: { opacity: 1, transform: [{ translateY: 0 }] },
        animations: {
          opacity: withTiming(0, { duration, easing }),
          transform: [{ translateY: withTiming(RISE_PX, { duration, easing }) }],
        },
      };
    };
  },
};

export const Layout = {
  /** Siblings glide to their new place when something is added or removed */
  reflow: () => tune(LinearTransition, MotionDurations.standard, MotionCurves.easeInOut),
};
