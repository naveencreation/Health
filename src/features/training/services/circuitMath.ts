import type { Circuit } from './trainingLocal';

export type CircuitPhaseKind = 'lead' | 'work' | 'rest' | 'round';
export interface CircuitPhase {
  kind: CircuitPhaseKind;
  durSec: number;
  step: number;
  round: number;
}

/** Work and rest by the clock: lead-in, then work/rest per step, a round rest between rounds. */
export function buildCircuitPhases(c: Circuit, leadSec = 5): CircuitPhase[] {
  const out: CircuitPhase[] = [];
  const n = c.steps.length;
  if (leadSec > 0) out.push({ kind: 'lead', durSec: leadSec, step: 0, round: 0 });
  for (let r = 0; r < c.rounds; r++) {
    c.steps.forEach((s, i) => {
      out.push({ kind: 'work', durSec: s.workSec, step: i, round: r });
      if (i < n - 1 && s.restSec > 0)
        out.push({ kind: 'rest', durSec: s.restSec, step: i, round: r });
    });
    if (r < c.rounds - 1 && c.roundRestSec > 0)
      out.push({ kind: 'round', durSec: c.roundRestSec, step: n - 1, round: r });
  }
  return out;
}

/** Total seconds of a circuit, without the lead-in. */
export function circuitTotalSec(c: Circuit): number {
  const per = c.steps.reduce(
    (sum, s, i) => sum + s.workSec + (i < c.steps.length - 1 ? s.restSec : 0),
    0
  );
  return per * c.rounds + (c.rounds > 1 ? c.roundRestSec * (c.rounds - 1) : 0);
}

/** "m:ss" for a number of seconds. */
export function clock(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** The exercise to show for a phase: rests and lead-in preview what is next. */
export function phaseExerciseIndex(c: Circuit, p: CircuitPhase): number {
  const last = c.steps.length - 1;
  if (p.kind === 'work') return p.step;
  if (p.kind === 'lead') return 0;
  if (p.kind === 'round') return 0;
  return Math.min(last, p.step + 1);
}
