import { Easing } from 'react-native-reanimated';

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
