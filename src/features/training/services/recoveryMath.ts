import { parseDateString, toDateString } from '@/utils/dateUtils';
import type { RecoveryEntry, RecoveryKind } from './trainingLocal';

export const RECOVERY_KINDS: Record<
  RecoveryKind,
  {
    name: string;
    sub: string;
    icon: 'flame-outline' | 'snow-outline' | 'swap-horizontal-outline' | 'cloud-outline';
    tone: 'heat' | 'cold' | 'rest';
  }
> = {
  sauna: { name: 'Sauna', sub: 'Time, heat and rounds', icon: 'flame-outline', tone: 'heat' },
  cold: { name: 'Cold plunge', sub: 'Ice bath or cold shower', icon: 'snow-outline', tone: 'cold' },
  contrast: {
    name: 'Contrast',
    sub: 'Hot and cold, round after round',
    icon: 'swap-horizontal-outline',
    tone: 'heat',
  },
  breath: {
    name: 'Breathing',
    sub: 'Guided, to slow everything down',
    icon: 'cloud-outline',
    tone: 'rest',
  },
};
export const FEEL_LABELS = ['Worse', 'Bad', 'Okay', 'Good', 'Better'] as const;

export const heatMin = (e: RecoveryEntry): number =>
  e.kind === 'sauna' || e.kind === 'contrast' ? (e.heat ?? 0) * (e.rounds ?? 1) : 0;
export const coldMin = (e: RecoveryEntry): number =>
  e.kind === 'cold' ? (e.cold ?? 0) : e.kind === 'contrast' ? (e.cold ?? 0) * (e.rounds ?? 1) : 0;
export const dayMin = (e: RecoveryEntry): number =>
  e.kind === 'breath' ? (e.min ?? 0) : heatMin(e) + coldMin(e);

/** Monday of the week containing `date` (YYYY-MM-DD). */
export function weekStartOf(date: string): string {
  const d = parseDateString(date);
  const back = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - back);
  return toDateString(d);
}
export function addDays(date: string, n: number): string {
  const d = parseDateString(date);
  d.setDate(d.getDate() + n);
  return toDateString(d);
}

export interface RecoveryWeek {
  weekStart: string;
  /** Minutes per weekday, Monday first */
  days: number[];
  heat: number;
  cold: number;
  breath: number;
  longestColdMin: number;
}
export function recoveryWeek(log: RecoveryEntry[], today: string): RecoveryWeek {
  const ws = weekStartOf(today);
  const we = addDays(ws, 6);
  const days = [0, 0, 0, 0, 0, 0, 0];
  let heat = 0;
  let cold = 0;
  let breath = 0;
  let longestColdMin = 0;
  for (const e of log) {
    if (e.kind === 'cold') longestColdMin = Math.max(longestColdMin, e.cold ?? 0);
    if (e.date < ws || e.date > we) continue;
    const idx = Math.round(
      (parseDateString(e.date).getTime() - parseDateString(ws).getTime()) / 86400000
    );
    if (idx >= 0 && idx < 7) days[idx] += dayMin(e);
    heat += heatMin(e);
    cold += coldMin(e);
    if (e.kind === 'breath') breath += e.min ?? 0;
  }
  return { weekStart: ws, days, heat, cold, breath, longestColdMin };
}

export const minutesLabel = (min: number): string => {
  const sec = Math.round(min * 60);
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
};
export const cToF = (c: number): number => Math.round((c * 9) / 5 + 32);
export const tempLabel = (c: number, fahrenheit: boolean): string =>
  fahrenheit ? `${cToF(c)} °F` : `${c} °C`;

export function entryDetail(e: RecoveryEntry, fahrenheit: boolean): string {
  const feel = e.feel ? ` · ${e.feel}/5` : '';
  const temp = e.tempC != null ? ` · ${tempLabel(e.tempC, fahrenheit)}` : '';
  if (e.kind === 'sauna') {
    const r = e.rounds ?? 1;
    return `${e.heat ?? 0} min${temp} · ${r} ${r === 1 ? 'round' : 'rounds'}${feel}`;
  }
  if (e.kind === 'cold') return `${minutesLabel(e.cold ?? 0)}${temp}${feel}`;
  if (e.kind === 'contrast')
    return `Heat ${e.heat ?? 0} min · Cold ${minutesLabel(e.cold ?? 0)} · ${e.rounds ?? 1} rounds${feel}`;
  return `${e.min ?? 0} min · ${e.pattern ?? 'Box'}`;
}

export interface RecoverySetup {
  kind: 'sauna' | 'cold' | 'contrast';
  heat: number;
  rest: number;
  cold: number;
  rounds: number;
}
export const DEFAULT_SETUP: Record<RecoverySetup['kind'], RecoverySetup> = {
  sauna: { kind: 'sauna', heat: 15, rest: 5, cold: 0, rounds: 2 },
  cold: { kind: 'cold', heat: 0, rest: 0, cold: 2, rounds: 1 },
  contrast: { kind: 'contrast', heat: 4, rest: 0, cold: 3, rounds: 3 },
};

export interface RecoveryPhase {
  kind: 'heat' | 'cold' | 'rest';
  durSec: number;
  round: number;
  /** Cold plunge: keeps counting up past the goal */
  open?: boolean;
}
export function recoveryPhases(s: RecoverySetup): RecoveryPhase[] {
  const out: RecoveryPhase[] = [];
  if (s.kind === 'sauna') {
    for (let r = 0; r < s.rounds; r++) {
      out.push({ kind: 'heat', durSec: s.heat * 60, round: r });
      if (r < s.rounds - 1 && s.rest > 0) out.push({ kind: 'rest', durSec: s.rest * 60, round: r });
    }
  } else if (s.kind === 'contrast') {
    for (let r = 0; r < s.rounds; r++) {
      out.push({ kind: 'heat', durSec: s.heat * 60, round: r });
      out.push({ kind: 'cold', durSec: Math.round(s.cold * 60), round: r });
    }
  } else {
    out.push({ kind: 'cold', durSec: Math.round(s.cold * 60), round: 0, open: true });
  }
  return out;
}

/** Turns what a timer run actually did into the entry to save; null when too short (< 10 s). */
export function entryFromRun(
  setup: RecoverySetup,
  phases: RecoveryPhase[],
  phaseIndex: number,
  leftSec: number,
  extraSec: number,
  elapsedSec: number,
  date: string,
  id: string
): RecoveryEntry | null {
  if (elapsedSec < 10) return null;
  let heatSec = 0;
  let coldSec = 0;
  let heatRounds = 0;
  let coldRounds = 0;
  phases.forEach((p, i) => {
    if (i > phaseIndex) return;
    const done = i < phaseIndex ? p.durSec : p.durSec - Math.max(0, leftSec);
    const coldDone = done + (p.open && i === phaseIndex ? extraSec : 0);
    if (p.kind === 'heat') {
      heatSec += done;
      if (done > 0) heatRounds++;
    }
    if (p.kind === 'cold') {
      coldSec += coldDone;
      if (coldDone > 0) coldRounds++;
    }
  });
  const e: RecoveryEntry = { id, kind: setup.kind, date, feel: 3 };
  if (setup.kind === 'sauna') {
    // What was actually done: rounds started and the average heat per started round
    const rounds = Math.max(1, heatRounds);
    e.heat = Math.max(1, Math.round(heatSec / 60 / rounds));
    e.rounds = rounds;
    if (setup.rest > 0 && rounds > 1) e.rest = setup.rest;
  } else if (setup.kind === 'cold') {
    e.cold = Math.max(0.5, Math.round((coldSec || elapsedSec) / 30) / 2);
  } else {
    const rounds = Math.max(1, heatRounds, coldRounds);
    e.heat = Math.max(1, Math.round(heatSec / 60 / Math.max(1, heatRounds)));
    e.cold = coldRounds ? Math.max(0.5, Math.round(coldSec / coldRounds / 30) / 2) : 0;
    e.rounds = rounds;
  }
  return e;
}

export type BreathPatternName = 'Box' | 'Relax' | 'Even';
export interface BreathStep {
  word: string;
  sec: number;
  /** Circle scale at the end of the step */
  scale: number;
}
export const BREATH_PATTERNS: Record<BreathPatternName, { label: string; steps: BreathStep[] }> = {
  Box: {
    label: 'Box 4-4-4-4',
    steps: [
      { word: 'Breathe in', sec: 4, scale: 1 },
      { word: 'Hold', sec: 4, scale: 1 },
      { word: 'Breathe out', sec: 4, scale: 0.5 },
      { word: 'Hold', sec: 4, scale: 0.5 },
    ],
  },
  Relax: {
    label: 'Relax 4-7-8',
    steps: [
      { word: 'Breathe in', sec: 4, scale: 1 },
      { word: 'Hold', sec: 7, scale: 1 },
      { word: 'Breathe out', sec: 8, scale: 0.5 },
    ],
  },
  Even: {
    label: 'Even 5-5',
    steps: [
      { word: 'Breathe in', sec: 5, scale: 1 },
      { word: 'Breathe out', sec: 5, scale: 0.5 },
    ],
  },
};

/** Which step of a repeating pattern a given elapsed time falls in. */
export function breathStepAt(pattern: BreathPatternName, elapsedSec: number) {
  const steps = BREATH_PATTERNS[pattern].steps;
  const cycle = steps.reduce((a, s) => a + s.sec, 0);
  let t = elapsedSec % cycle;
  for (let i = 0; i < steps.length; i++) {
    if (t < steps[i].sec) return { index: i, step: steps[i], leftSec: steps[i].sec - t };
    t -= steps[i].sec;
  }
  return { index: 0, step: steps[0], leftSec: steps[0].sec };
}
