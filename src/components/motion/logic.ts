/**
 * Pure value logic for the motion components (no React, no Reanimated).
 * Everything here is unit-tested in __tests__/logic.test.ts.
 */

// ---------------------------------------------------------------------------
// Snap and clamp
// ---------------------------------------------------------------------------

/** Number of decimals needed to represent `step` (2.5 -> 1, 0.25 -> 2, 5 -> 0). */
export function decimalsOf(step: number): number {
  if (!Number.isFinite(step) || step <= 0) return 0;
  let decimals = 0;
  let scaled = step;
  while (decimals < 6 && Math.abs(scaled - Math.round(scaled)) > 1e-9) {
    scaled *= 10;
    decimals += 1;
  }
  return decimals;
}

/** Round to a number of decimals, removing float noise (0.1 + 0.2 -> 0.3). */
export function roundTo(value: number, decimals: number): number {
  const f = 10 ** decimals;
  return Math.round(value * f) / f;
}

/** Snap `value` to the nearest `min + k * step`, clamped to [min, max]. */
export function snapToStep(value: number, step: number, min = 0, max = Number.POSITIVE_INFINITY) {
  if (!(step > 0)) return Math.min(max, Math.max(min, value));
  const k = Math.round((value - min) / step);
  const snapped = roundTo(min + k * step, Math.max(decimalsOf(step), decimalsOf(min)));
  return Math.min(max, Math.max(min, snapped));
}

export interface ClampResult {
  value: number;
  atMin: boolean;
  atMax: boolean;
  /** True when the input was outside [min, max] and had to be clamped. */
  limited: boolean;
}

/** Clamp to [min, max] and report which limit (if any) was hit. */
export function clampWithLimit(value: number, min: number, max: number): ClampResult {
  const clamped = Math.min(max, Math.max(min, value));
  return {
    value: clamped,
    atMin: clamped <= min,
    atMax: clamped >= max,
    limited: clamped !== value,
  };
}

export interface StepResult {
  value: number;
  changed: boolean;
  /** The requested step ran into min or max (a warning haptic + shake). */
  hitLimit: boolean;
}

/** One stepper step: current + delta, clamped, float-noise free. */
export function stepValue(
  current: number,
  delta: number,
  min: number,
  max: number,
  decimals = 2
): StepResult {
  const target = roundTo(current + delta, decimals);
  const { value, limited } = clampWithLimit(target, min, max);
  return { value, changed: value !== current, hitLimit: limited };
}

/** Index (0-based) of the detent nearest to a scroll offset. */
export function indexFromOffset(offset: number, itemSize: number, count: number): number {
  if (count <= 0 || itemSize <= 0) return 0;
  return Math.min(count - 1, Math.max(0, Math.round(offset / itemSize)));
}

/** Number of detents for a min/max/step range. */
export function stepCount(min: number, max: number, step: number): number {
  if (!(step > 0) || max < min) return 1;
  return Math.floor(roundTo((max - min) / step, 6)) + 1;
}

export function valueFromIndex(index: number, min: number, step: number): number {
  return roundTo(min + index * step, Math.max(decimalsOf(step), decimalsOf(min)));
}

export function indexFromValue(value: number, min: number, max: number, step: number): number {
  const count = stepCount(min, max, step);
  const raw = Math.round((value - min) / step);
  return Math.min(count - 1, Math.max(0, raw));
}

// ---------------------------------------------------------------------------
// Hold-to-repeat
// ---------------------------------------------------------------------------

export const REPEAT_DELAY_MS = 400;
export const REPEAT_START_MS = 120;
export const REPEAT_MIN_MS = 60;
/** Ticks needed to accelerate from REPEAT_START_MS down to REPEAT_MIN_MS. */
export const REPEAT_ACCEL_TICKS = 8;

/** Delay before repeat tick `n` (0-based): 120 ms accelerating linearly to 60 ms. */
export function repeatIntervalAt(n: number): number {
  const t = Math.min(1, Math.max(0, n) / REPEAT_ACCEL_TICKS);
  return Math.round(REPEAT_START_MS - (REPEAT_START_MS - REPEAT_MIN_MS) * t);
}

export function repeatSchedule(ticks: number): number[] {
  return Array.from({ length: Math.max(0, ticks) }, (_, i) => repeatIntervalAt(i));
}

// ---------------------------------------------------------------------------
// Swipe
// ---------------------------------------------------------------------------

export const SWIPE_COMMIT_RATIO = 0.4;
export const SWIPE_CLAIM_DX = 8;

/** Only claim a gesture that is clearly horizontal, so vertical scrolling keeps working. */
export function shouldClaimSwipe(dx: number, dy: number): boolean {
  const adx = Math.abs(dx);
  return adx > SWIPE_CLAIM_DX && adx > Math.abs(dy);
}

/** 0..1 share of the row width that has been dragged (direction ignored). */
export function swipeProgress(dx: number, width: number): number {
  if (width <= 0) return 0;
  return Math.min(1, Math.abs(dx) / width);
}

/** Past 40% of the width the row locks to commit. */
export function isSwipeLocked(dx: number, width: number): boolean {
  return swipeProgress(dx, width) >= SWIPE_COMMIT_RATIO;
}

export type SwipeOutcome = 'commit' | 'cancel';

export function swipeOutcome(dx: number, width: number): SwipeOutcome {
  return isSwipeLocked(dx, width) ? 'commit' : 'cancel';
}

// ---------------------------------------------------------------------------
// NumberRoll digit diff
// ---------------------------------------------------------------------------

export interface DigitDiff {
  /** Character shown after the change. */
  char: string;
  /** Character shown before the change, or null when the slot is new. */
  prev: string | null;
  changed: boolean;
  /** 1 = roll up (value increased), -1 = roll down. */
  direction: 1 | -1;
}

function numericOf(text: string): number {
  const n = Number(text.replace(/[^0-9.-]/g, ''));
  return Number.isFinite(n) ? n : 0;
}

/**
 * Align two strings from the right and report which characters changed and which way they roll.
 * Direction follows the numeric value of the whole string (increase rolls up).
 */
export function diffDigits(prev: string, next: string): DigitDiff[] {
  const direction: 1 | -1 = numericOf(next) >= numericOf(prev) ? 1 : -1;
  const out: DigitDiff[] = [];
  for (let i = 0; i < next.length; i += 1) {
    const char = next[i];
    const prevIndex = prev.length - (next.length - i);
    const prevChar = prevIndex >= 0 ? prev[prevIndex] : null;
    out.push({ char, prev: prevChar, changed: prevChar !== char, direction });
  }
  return out;
}

// ---------------------------------------------------------------------------
// CountUp easing
// ---------------------------------------------------------------------------

/** Quartic ease-out, close to the (0.16, 1, 0.3, 1) decelerate curve. t in 0..1. */
export function decelerate(t: number): number {
  const c = Math.min(1, Math.max(0, t));
  return 1 - (1 - c) ** 4;
}

export function countUpValue(elapsedMs: number, durationMs: number, to: number, from = 0): number {
  if (durationMs <= 0) return to;
  return from + (to - from) * decelerate(elapsedMs / durationMs);
}

// ---------------------------------------------------------------------------
// Confetti
// ---------------------------------------------------------------------------

export interface ConfettiParticle {
  /** Launch angle in radians (upward fan). */
  angle: number;
  distance: number;
  size: number;
  rotation: number;
  colorIndex: number;
}

/** Deterministic pseudo-random in 0..1 from an integer seed. */
export function seeded(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export function confettiParticles(count: number, colorCount: number): ConfettiParticle[] {
  return Array.from({ length: Math.max(0, count) }, (_, i) => ({
    // Fan across the upper half-plane, with jitter
    angle: -Math.PI + ((i + seeded(i + 1) * 0.8) / Math.max(1, count)) * Math.PI,
    distance: 70 + seeded(i + 101) * 90,
    size: 5 + Math.round(seeded(i + 201) * 4),
    rotation: (seeded(i + 301) - 0.5) * 720,
    colorIndex: i % Math.max(1, colorCount),
  }));
}
