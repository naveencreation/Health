import { useCallback, useEffect, useRef, useState } from 'react';
import { ClockState, PhaseSpec, initClock, skipClock, tickClock } from '../services/phaseClock';

const TICK_MS = 200;

/** What the players show: whole seconds. State updates only when one of these changes. */
const displayKey = (s: ClockState) =>
  `${s.index}|${s.done ? 1 : 0}|${Math.ceil(s.leftMs / 1000)}|${Math.round(s.extraMs / 1000)}|${Math.round(
    s.elapsedMs / 1000
  )}`;

/**
 * Drives a phase clock from real time. `active` false freezes it (the lead-in countdown, a
 * closed sheet). `onPhaseChange` fires with the new index when the clock moves on or finishes.
 */
export function usePhaseRun(
  phases: PhaseSpec[],
  active: boolean,
  onPhaseChange?: (index: number, done: boolean) => void
) {
  const [clock, setClock] = useState<ClockState>(() => initClock(phases));
  const [paused, setPaused] = useState(false);
  /** Bumps on a skip, so a ring driven from the clock restarts even when the phase index held. */
  const [epoch, setEpoch] = useState(0);
  const clockRef = useRef(clock);
  const phasesRef = useRef(phases);
  const cbRef = useRef(onPhaseChange);
  useEffect(() => {
    phasesRef.current = phases;
    cbRef.current = onPhaseChange;
  });

  const apply = useCallback((next: ClockState) => {
    const prev = clockRef.current;
    clockRef.current = next;
    // The clock is read at 5 Hz internally but the screen shows whole seconds: re-render at 1 Hz
    if (displayKey(next) !== displayKey(prev)) setClock(next);
    if (next.index !== prev.index || next.done !== prev.done)
      cbRef.current?.(next.index, next.done);
  }, []);

  useEffect(() => {
    if (!active || paused || clock.done) return;
    let last = Date.now();
    const id = setInterval(() => {
      const now = Date.now();
      const delta = now - last;
      last = now;
      apply(tickClock(clockRef.current, delta, phasesRef.current));
    }, TICK_MS);
    return () => clearInterval(id);
  }, [active, paused, clock.done, apply]);

  return {
    clock,
    /** The live clock (5 Hz), for the moment a ring or a save needs the exact time. */
    getClock: () => clockRef.current,
    epoch,
    paused,
    togglePause: () => setPaused(p => !p),
    pause: () => setPaused(true),
    skip: (dir: 1 | -1) => {
      apply(skipClock(clockRef.current, dir, phasesRef.current));
      setEpoch(e => e + 1);
    },
    finish: () => apply({ ...clockRef.current, done: true }),
  };
}
