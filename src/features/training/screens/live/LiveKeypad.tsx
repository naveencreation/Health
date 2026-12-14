import React, { useMemo } from 'react';
import { displayToKg, kgToDisplay, WeightUnit } from '@/utils/units';
import { KeypadField, NumericKeypadSheet } from '../../components/NumericKeypadSheet';
import { machineIncrementForDisplay } from '../../components/MachineIncrementPicker';
import { SessionExercise, WorkoutSession, WorkoutSet } from '../../types/training.types';

export interface KeypadTarget {
  exUid: string;
  setId: string;
  field: KeypadField;
}

export interface LiveKeypadProps {
  /** False slides the sheet out; the caller keeps `target` and `exercise` until it is gone. Default true. */
  visible?: boolean;
  target: KeypadTarget;
  exercise: SessionExercise;
  history: WorkoutSession[];
  weightUnit: WeightUnit;
  /** Global weight step in kg and lb, from the training settings. */
  weightStepKg: number;
  weightStepLb?: number;
  /** Selected machine increment in kg, when one is chosen. */
  machineStepKg?: number;
  rpeMode: 'off' | 'rpe' | 'rir';
  onUpdateSet: (exUid: string, setId: string, patch: Partial<WorkoutSet>) => void;
  onChangeTarget: (next: KeypadTarget | null) => void;
}

const FIELD_WORD: Record<KeypadField, string> = {
  weight: 'Weight',
  reps: 'Reps',
  duration: 'Duration',
  distance: 'Distance',
};

/** Recent values for one field of one exercise: this session first, then past sessions. */
export function collectRecentValues(
  exercise: SessionExercise,
  field: KeypadField,
  history: WorkoutSession[],
  weightUnit: WeightUnit
): number[] {
  const values: number[] = [];
  const pushVal = (v: number | null | undefined) => {
    if (typeof v !== 'number' || !Number.isFinite(v) || v <= 0) return;
    values.push(v);
  };
  const isAssisted = exercise.exerciseType === 'assisted';
  const formatWeight = (kg: number) => {
    const disp = kgToDisplay(Math.abs(kg), weightUnit);
    return isAssisted && disp > 0 ? -disp : disp;
  };
  const past = history
    .map(sess => sess.exercises.find(e => e.exerciseId === exercise.exerciseId))
    .filter((e): e is NonNullable<typeof e> => Boolean(e));

  if (field === 'weight') {
    for (const s of exercise.sets) {
      if (s.weightKg != null && s.weightKg > 0) values.push(formatWeight(s.weightKg));
      if (s.prevWeightKg != null && s.prevWeightKg > 0) values.push(formatWeight(s.prevWeightKg));
    }
    for (const found of past) {
      for (const s of found.sets) {
        if (s.done && s.weightKg != null && s.weightKg > 0) values.push(formatWeight(s.weightKg));
      }
    }
  } else if (field === 'reps') {
    for (const s of exercise.sets) {
      pushVal(s.reps);
      pushVal(s.prevReps);
    }
    for (const found of past) {
      for (const s of found.sets) if (s.done) pushVal(s.reps);
    }
  } else if (field === 'duration') {
    for (const s of exercise.sets) {
      pushVal(s.durationSec);
      pushVal(s.prevDurationSec);
    }
  } else {
    for (const s of exercise.sets) pushVal(s.distanceKm);
  }
  return values;
}

function initialValueFor(
  set: WorkoutSet,
  field: KeypadField,
  exercise: SessionExercise,
  weightUnit: WeightUnit
): string {
  if (field === 'weight') {
    if (set.weightKg == null) return '';
    if (exercise.exerciseType === 'assisted') {
      return set.weightKg === 0 ? '0' : String(-kgToDisplay(Math.abs(set.weightKg), weightUnit));
    }
    return String(kgToDisplay(set.weightKg, weightUnit));
  }
  if (field === 'reps') return set.reps != null ? String(set.reps) : '';
  if (field === 'duration') return set.durationSec != null ? String(set.durationSec) : '';
  return set.distanceKm != null ? String(set.distanceKm) : '';
}

export const LiveKeypad: React.FC<LiveKeypadProps> = ({
  visible = true,
  target,
  exercise,
  history,
  weightUnit,
  weightStepKg,
  weightStepLb,
  machineStepKg,
  rpeMode,
  onUpdateSet,
  onChangeTarget,
}) => {
  const setIndex = exercise.sets.findIndex(s => s.id === target.setId);
  const set = exercise.sets[setIndex];

  const recentValues = useMemo(
    () => collectRecentValues(exercise, target.field, history, weightUnit),
    [exercise, target.field, history, weightUnit]
  );

  if (!set) return null;

  const type = exercise.exerciseType;
  const isLastSet = setIndex + 1 >= exercise.sets.length;
  const nextField: KeypadField | null =
    target.field === 'weight' && type !== 'duration'
      ? 'reps'
      : target.field === 'duration' && type === 'distance_duration'
        ? 'distance'
        : null;
  const nextLabel = nextField
    ? `Next → ${FIELD_WORD[nextField]}`
    : !isLastSet
      ? 'Next set →'
      : undefined;

  const unitLabel =
    target.field === 'weight'
      ? weightUnit
      : target.field === 'duration'
        ? 'sec'
        : target.field === 'distance'
          ? 'km'
          : 'reps';

  const stepIncrement =
    machineStepKg === undefined
      ? weightUnit === 'lbs'
        ? (weightStepLb ?? 5)
        : weightStepKg
      : machineIncrementForDisplay(machineStepKg, weightUnit);

  const allowNegative = target.field === 'weight' && type === 'assisted';
  const fieldWord = allowNegative ? 'Assist' : FIELD_WORD[target.field];

  const handleConfirm = (num: number, nextRpe: number | undefined, advanceNext?: boolean) => {
    const patch: Partial<WorkoutSet> = { rpe: nextRpe };
    if (target.field === 'weight') {
      patch.weightKg = displayToKg(allowNegative ? Math.abs(num) : num, weightUnit);
    } else if (target.field === 'reps') {
      patch.reps = Math.round(num);
    } else if (target.field === 'duration') {
      patch.durationSec = Math.round(num);
    } else {
      patch.distanceKm = num;
    }
    onUpdateSet(target.exUid, target.setId, patch);

    if (advanceNext) {
      if (nextField) {
        onChangeTarget({ exUid: target.exUid, setId: target.setId, field: nextField });
        return;
      }
      if (!isLastSet) {
        onChangeTarget({
          exUid: target.exUid,
          setId: exercise.sets[setIndex + 1].id,
          field: type === 'duration' || type === 'distance_duration' ? 'duration' : 'weight',
        });
        return;
      }
    }
    onChangeTarget(null);
  };

  return (
    <NumericKeypadSheet
      visible={visible}
      title={`Set ${setIndex + 1} · ${fieldWord}`}
      subtitle={exercise.name}
      field={target.field}
      unitLabel={unitLabel}
      initialValue={initialValueFor(set, target.field, exercise, weightUnit)}
      stepIncrement={stepIncrement}
      recentValues={recentValues}
      allowNegative={allowNegative}
      rpeMode={rpeMode}
      initialRpe={set.rpe}
      nextLabel={nextLabel}
      onConfirm={handleConfirm}
      onClose={() => onChangeTarget(null)}
    />
  );
};
