import { createContext, useContext } from 'react';
import { DailyLogContextValue } from './types';

export const DailyLogContext = createContext<DailyLogContextValue | undefined>(undefined);

export function useDailyLog(): DailyLogContextValue {
  const context = useContext(DailyLogContext);
  if (!context) {
    throw new Error('useDailyLog must be used within a DailyLogProvider or HealthProvider');
  }
  return context;
}
