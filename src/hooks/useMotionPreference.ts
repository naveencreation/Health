import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/** Start conservatively until the system preference is known. */
export function useMotionPreference(): boolean {
  const [reduced, setReduced] = useState(true);

  useEffect(() => {
    let mounted = true;
    let changed = false;
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', value => {
      changed = true;
      setReduced(value);
    });
    AccessibilityInfo.isReduceMotionEnabled()
      .then(value => {
        if (mounted && !changed) setReduced(value);
      })
      .catch(() => {});
    return () => {
      mounted = false;
      subscription.remove();
    };
  }, []);

  return reduced;
}
