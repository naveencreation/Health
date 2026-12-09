import React, { useMemo, useState } from 'react';
import { getExerciseCatalog } from '../data/exerciseCatalog';
import { useTraining } from '../hooks/useTraining';
import { applyExerciseVisibility, searchExercises } from '../services/exerciseSearch';
import type { ExerciseDefinition } from '../types/training.types';
import { ExercisePickerSheet } from './sheets/ExercisePickerSheet';

/** The shared exercise search sheet, wired to the catalogue plus the user's custom exercises. */
export const ExercisePick: React.FC<{
  visible: boolean;
  onClose: () => void;
  onPick: (exercise: ExerciseDefinition) => void;
}> = ({ visible, onClose, onPick }) => {
  const { customExercises, exerciseOverrides } = useTraining();
  const [query, setQuery] = useState('');
  const catalog = useMemo(
    () =>
      applyExerciseVisibility(
        [...getExerciseCatalog(), ...customExercises.filter(c => !c.deleted)],
        exerciseOverrides
      ),
    [customExercises, exerciseOverrides]
  );
  const results = useMemo(
    () => searchExercises({ exercises: catalog, query }).slice(0, 60),
    [catalog, query]
  );
  return (
    <ExercisePickerSheet
      visible={visible}
      mode="add"
      query={query}
      results={results}
      sameMuscleOnly={false}
      myGymOnly={false}
      onChangeQuery={setQuery}
      onToggleSameMuscle={() => {}}
      onToggleMyGym={() => {}}
      onPick={ex => {
        setQuery('');
        onPick(ex);
      }}
      onClose={() => {
        setQuery('');
        onClose();
      }}
    />
  );
};

/** Exercise display name from an id (catalogue or custom). */
export function useExerciseName() {
  const { customExercises } = useTraining();
  return (id?: string | null): string => {
    if (!id) return '';
    const custom = customExercises.find(c => c.id === id || c.slug === id);
    if (custom) return custom.name;
    return getExerciseCatalog().find(c => c.id === id || c.slug === id)?.name ?? id;
  };
}
