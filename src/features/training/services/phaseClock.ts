/**
 * A pure multi-phase countdown clock for the circuit and recovery timers. The driver adds real
 * elapsed milliseconds, so a timer that was frozen while the app was in the background catches
 * up to the true time (carrying over leftovers across phases) instead of drifting.
 */
export interface PhaseSpec {
  durMs: number;
  /** Keeps counting up past zero instead of moving on (a cold plunge) */
  open?: boolean;
}
export interface ClockState {
  index: number;
  leftMs: number;
  extraMs: number;
  elapsedMs: number;
  done: boolean;
}

export const initClock = (p: PhaseSpec[]): ClockState => ({
  index: 0,
  leftMs: p[0]?.durMs ?? 0,
  extraMs: 0,
  elapsedMs: 0,
  done: p.length === 0,
});

export function tickClock(s: ClockState, deltaMs: number, p: PhaseSpec[]): ClockState {
  if (s.done || deltaMs <= 0 || p.length === 0) return s;
  let { index, leftMs, extraMs } = s;
  let rem = deltaMs;
  let used = 0;
  while (rem > 0) {
    const ph = p[index];
    if (ph.open && leftMs <= 0) {
      extraMs += rem;
      used += rem;
      rem = 0;
      break;
    }
    if (rem < leftMs) {
      leftMs -= rem;
      used += rem;
      rem = 0;
      break;
    }
    rem -= leftMs;
    used += leftMs;
    if (ph.open) {
      leftMs = 0;
      extraMs += rem;
      used += rem;
      rem = 0;
      break;
    }
    if (index + 1 >= p.length) {
      return { index, leftMs: 0, extraMs, elapsedMs: s.elapsedMs + used, done: true };
    }
    index += 1;
    leftMs = p[index].durMs;
  }
  return { index, leftMs, extraMs, elapsedMs: s.elapsedMs + used, done: false };
}

/** Jump to the next (1) or previous (-1) phase, restarting its clock. Past the last one it is done. */
export function skipClock(s: ClockState, dir: 1 | -1, p: PhaseSpec[]): ClockState {
  if (s.done || p.length === 0) return s;
  const next = s.index + dir;
  if (next >= p.length) return { ...s, leftMs: 0, extraMs: 0, done: true };
  const index = Math.max(0, next);
  return { ...s, index, leftMs: p[index].durMs, extraMs: 0 };
}

/** 0..1 through the current phase. */
export function phaseProgress(s: ClockState, p: PhaseSpec[]): number {
  const ph = p[s.index];
  if (!ph || ph.durMs <= 0) return 1;
  if (ph.open && s.leftMs <= 0) return 1;
  return Math.min(1, Math.max(0, 1 - s.leftMs / ph.durMs));
}
