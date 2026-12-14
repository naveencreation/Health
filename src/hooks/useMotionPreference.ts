import { useReducedMotionPref } from '@/components/motion/useReducedMotionPref';

/** Reduced-motion preference; one source shared with every motion primitive (synchronous). */
export function useMotionPreference(): boolean {
  return useReducedMotionPref();
}
