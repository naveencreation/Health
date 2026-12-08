import { parseDateString, shiftDateClamped } from '@/utils/dateUtils';
import {
  ActiveProgramState,
  Routine,
  TrainingProgram,
  TrainingProgramDay,
} from '../types/training.types';

/**
 * Pure resolution of which program day is scheduled for a local `YYYY-MM-DD` date.
 * Honours per-weekday routine overrides (`routineWeekdays`) and the skipped date.
 */

function resolveWeekdayRoutineOrProgramDay(
  programs: TrainingProgram[],
  activeProgram: ActiveProgramState,
  dateStr: string,
  routines?: Routine[]
): TrainingProgramDay | null {
  const weekday = parseDateString(dateStr).getDay();
  const customRoutineId = activeProgram.routineWeekdays?.[String(weekday)];
  if (customRoutineId && Array.isArray(routines)) {
    const matched = routines.find(r => r.id === customRoutineId && !r.deleted && !r.archived);
    if (matched) {
      return {
        label: matched.name,
        routineId: matched.id,
        exercises: matched.exercises.map(e => e.exerciseId),
      };
    }
  }

  const program = programs.find(p => p.id === activeProgram.programId);
  if (!program || program.days.length === 0) return null;

  if (activeProgram.scheduleKind === 'weekdays') {
    const slot = activeProgram.weekdays.indexOf(weekday);
    if (slot < 0) return null;
    return program.days[slot % program.days.length] ?? null;
  }

  return program.days[activeProgram.rotationIndex % program.days.length] ?? null;
}

export function resolveScheduledProgramDay(
  programs: TrainingProgram[],
  activeProgram: ActiveProgramState | null | undefined,
  todayStr: string,
  routines?: Routine[]
): TrainingProgramDay | null {
  if (!activeProgram) return null;
  if (activeProgram.skippedDate === todayStr) return null;
  return resolveWeekdayRoutineOrProgramDay(programs, activeProgram, todayStr, routines);
}

export function resolveTomorrowProgramDay(
  programs: TrainingProgram[],
  activeProgram: ActiveProgramState | null | undefined,
  todayStr: string,
  routines?: Routine[]
): TrainingProgramDay | null {
  if (!activeProgram) return null;

  if (activeProgram.scheduleKind === 'rotation') {
    const program = programs.find(p => p.id === activeProgram.programId);
    if (!program || program.days.length === 0) return null;
    return program.days[(activeProgram.rotationIndex + 1) % program.days.length] ?? null;
  }

  for (let offset = 1; offset <= 7; offset++) {
    const nextDateStr = shiftDateClamped(todayStr, offset, '9999-12-31');
    const resolved = resolveWeekdayRoutineOrProgramDay(
      programs,
      activeProgram,
      nextDateStr,
      routines
    );
    if (resolved) return resolved;
  }
  return null;
}

/**
 * True when a finished session is the one the rotation program currently points at, so the
 * rotation should advance. Freestyle, AI-proposed and unrelated-routine sessions never advance it.
 */
export function shouldAdvanceRotation(
  programs: TrainingProgram[],
  activeProgram: ActiveProgramState | null | undefined,
  finished: { routineId?: string | null; name: string; backdated?: boolean }
): boolean {
  if (!activeProgram || activeProgram.scheduleKind !== 'rotation') return false;
  const program = programs.find(p => p.id === activeProgram.programId);
  if (!program || program.days.length === 0) return false;
  const day = program.days[activeProgram.rotationIndex % program.days.length];
  if (!day) return false;
  if (day.routineId) return finished.routineId === day.routineId;
  // Template days without a routine start as a draft with the day label and no routine
  return !finished.routineId && !finished.backdated && finished.name === day.label;
}

/**
 * Weekdays (0=Sun..6=Sat) the workout reminder should fire on, or undefined for every day.
 * Rotation programs advance by completed workouts rather than by calendar day, so they are daily.
 */
export function trainingReminderWeekdays(
  activeProgram: ActiveProgramState | null | undefined
): number[] | undefined {
  if (!activeProgram || activeProgram.scheduleKind !== 'weekdays') return undefined;
  const customDays = Object.entries(activeProgram.routineWeekdays ?? {})
    .filter(([, rid]) => Boolean(rid))
    .map(([wd]) => Number(wd))
    .filter(n => !Number.isNaN(n));
  return Array.from(new Set([...(activeProgram.weekdays ?? []), ...customDays]));
}
