import { useReducedMotion } from 'react-native-reanimated';

/**
 * Shared reduced-motion preference for every motion primitive. Reanimated reads the OS setting
 * synchronously, so the first frame is already correct (the AccessibilityInfo based
 * `useMotionPreference` starts as `true` until its async check resolves).
 */
export function useReducedMotionPref(): boolean {
  return useReducedMotion();
}
