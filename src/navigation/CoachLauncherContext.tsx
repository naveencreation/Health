import React, { createContext, useContext } from 'react';

const CoachLauncherContext = createContext<(() => void) | null>(null);

/**
 * Lets deep screens open the coach tab without a callback threaded through every parent.
 * App.tsx provides it around the tabs; outside a provider there is no coach to open.
 */
export const CoachLauncherProvider: React.FC<{
  onOpenCoach: () => void;
  children: React.ReactNode;
}> = ({ onOpenCoach, children }) => (
  <CoachLauncherContext.Provider value={onOpenCoach}>{children}</CoachLauncherContext.Provider>
);

/** The function that opens the coach tab, or null when none is provided. */
export const useCoachLauncher = (): (() => void) | null => useContext(CoachLauncherContext);
