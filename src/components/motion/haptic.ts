import { haptics } from '@/utils/haptics';

/** Haptic names from MOTION.md, mapped to `src/utils/haptics.ts`. */
export type HapticKind = 'selection' | 'light' | 'medium' | 'heavy' | 'success' | 'warning';

const MAP = {
  selection: 'selection',
  light: 'impactLight',
  medium: 'impactMedium',
  heavy: 'impactHeavy',
  success: 'success',
  warning: 'warning',
} as const;

/** Fire-and-forget; never throws (also tolerates partially mocked haptics in tests). */
export function fireHaptic(kind: HapticKind): void {
  try {
    const fn = (haptics as unknown as Record<string, (() => Promise<void>) | undefined>)[MAP[kind]];
    fn?.()?.catch?.(() => {});
  } catch {
    // no haptic
  }
}
