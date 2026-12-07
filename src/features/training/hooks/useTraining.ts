import { useContext } from 'react';
import { TrainingContext, TrainingContextValue } from '../context/TrainingContext';

export function useTraining(): TrainingContextValue {
  const ctx = useContext(TrainingContext);
  if (!ctx) {
    throw new Error('useTraining must be used within TrainingProvider');
  }
  return ctx;
}

export function useOptionalTraining(): TrainingContextValue | null {
  return useContext(TrainingContext);
}
