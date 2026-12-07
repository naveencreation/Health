import { useContext } from 'react';
import {
  TrainingSessionContext,
  TrainingSessionContextValue,
} from '../context/TrainingSessionContext';

export function useTrainingSession(): TrainingSessionContextValue {
  const ctx = useContext(TrainingSessionContext);
  if (!ctx) {
    throw new Error('useTrainingSession must be used within TrainingSessionProvider');
  }
  return ctx;
}

export function useOptionalTrainingSession(): TrainingSessionContextValue | null {
  return useContext(TrainingSessionContext) ?? null;
}
