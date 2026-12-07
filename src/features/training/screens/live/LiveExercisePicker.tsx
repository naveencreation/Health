import React, { useMemo, useState } from 'react';
import { ExercisePickerSheet } from '../../components/sheets/ExercisePickerSheet';
import { searchExercises } from '../../services/exerciseSearch';
import { ExerciseDefinition, GymProfile, SessionExercise } from '../../types/training.types';

export type PickerMode = { type: 'add' | 'swap'; exUid?: string };

export interface LiveExercisePickerProps {
  mode: PickerMode | null;
  catalog: ExerciseDefinition[];
  activeGym: GymProfile;
  /** The exercise being swapped, when `mode.type` is `swap`. */
  swapTarget?: SessionExercise;
  onAdd: (exercise: ExerciseDefinition) => boolean | void;
  onSwap: (exUid: string, replacement: ExerciseDefinition) => void;
  onClose: () => void;
}

/** Search state and ranking for the add / swap exercise picker. */
export const LiveExercisePicker: React.FC<LiveExercisePickerProps> = ({
  mode,
  catalog,
  activeGym,
  swapTarget,
  onAdd,
  onSwap,
  onClose,
}) => {
  const [query, setQuery] = useState('');
  const [sameMuscleOnly, setSameMuscleOnly] = useState(true);
  const [myGymOnly, setMyGymOnly] = useState(false);

  const reset = () => {
    setQuery('');
    setSameMuscleOnly(true);
    setMyGymOnly(false);
  };

  const isSwap = mode?.type === 'swap';
  const results = useMemo(() => {
    const base = searchExercises({
      exercises: catalog,
      query,
      myGymOnly: isSwap ? myGymOnly : false,
      gym: activeGym,
    });
    if (!isSwap || !swapTarget) return base.slice(0, 40);
    const candidates = base.filter(ex => ex.id !== swapTarget.exerciseId);
    const filtered = sameMuscleOnly
      ? candidates.filter(ex => ex.primaryMuscle === swapTarget.primaryMuscle)
      : [...candidates].sort((a, b) => {
          const aMatch = a.primaryMuscle === swapTarget.primaryMuscle ? 0 : 1;
          const bMatch = b.primaryMuscle === swapTarget.primaryMuscle ? 0 : 1;
          return aMatch - bMatch;
        });
    return filtered.slice(0, 40);
  }, [activeGym, catalog, isSwap, myGymOnly, query, sameMuscleOnly, swapTarget]);

  return (
    <ExercisePickerSheet
      visible={mode != null}
      mode={isSwap ? 'swap' : 'add'}
      query={query}
      results={results}
      sameMuscleOnly={sameMuscleOnly}
      myGymOnly={myGymOnly}
      onChangeQuery={setQuery}
      onToggleSameMuscle={() => setSameMuscleOnly(v => !v)}
      onToggleMyGym={() => setMyGymOnly(v => !v)}
      onPick={exercise => {
        if (mode?.type === 'swap' && mode.exUid) onSwap(mode.exUid, exercise);
        else onAdd(exercise);
        reset();
        onClose();
      }}
      onClose={() => {
        reset();
        onClose();
      }}
    />
  );
};
