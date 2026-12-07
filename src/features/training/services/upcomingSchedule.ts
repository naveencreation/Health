import { shiftDateClamped } from '@/utils/dateUtils';
import type { ActiveProgramState, Routine, TrainingProgram } from '../types/training.types';
import { resolveScheduledProgramDay } from './schedule';

export interface UpcomingDay {
  /** Local `YYYY-MM-DD`, or null for a rotation program (which has no fixed dates). */
  dateStr: string | null;
  label: string;
  exerciseCount: number;
}

const FAR_FUTURE = '9999-12-31';

/**
 * The next scheduled training days after today. A weekday schedule looks ahead up to two weeks;
 * a rotation program lists the following split days in order, without dates.
 */
export function buildUpcomingDays(
  programs: TrainingProgram[],
  activeProgram: ActiveProgramState | null | undefined,
  routines: Routine[],
  todayStr: string,
  count = 3
): UpcomingDay[] {
  if (!activeProgram) return [];
  const result: UpcomingDay[] = [];

  const hasWeekdayRoutines = Object.values(activeProgram.routineWeekdays ?? {}).some(Boolean);
  if (activeProgram.scheduleKind === 'rotation' && !hasWeekdayRoutines) {
    const program = programs.find(p => p.id === activeProgram.programId);
    if (!program || program.days.length === 0) return [];
    // Today's rotation day is the one at rotationIndex, so the upcoming ones follow it
    for (let step = 1; step <= Math.min(count, program.days.length - 1); step++) {
      const day = program.days[(activeProgram.rotationIndex + step) % program.days.length];
      result.push({ dateStr: null, label: day.label, exerciseCount: day.exercises.length });
    }
    return result;
  }

  for (let offset = 1; offset <= 14 && result.length < count; offset++) {
    const dateStr = shiftDateClamped(todayStr, offset, FAR_FUTURE);
    const day = resolveScheduledProgramDay(programs, activeProgram, dateStr, routines);
    if (day) result.push({ dateStr, label: day.label, exerciseCount: day.exercises.length });
  }
  return result;
}
