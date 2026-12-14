import React, { useEffect } from 'react';
import { StyleProp, StyleSheet, ViewStyle } from 'react-native';
import Animated, {
  SharedValue,
  cancelAnimation,
  makeMutable,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { Colors } from '@/theme/colors';
import { ControlRadii } from '@/theme/controls';
import { MotionCurves, MotionDurations } from '@/theme/motion';
import { useReducedMotionPref } from '@/components/motion/useReducedMotionPref';

const REST_OPACITY = 0.65;

/**
 * One pulse shared by every Skeleton on screen, so all blocks breathe in sync instead of each
 * starting its own loop at the moment it mounted. Runs while at least one block is mounted.
 */
let sharedPulse: SharedValue<number> | null = null;
let blocks = 0;

function getSharedPulse(): SharedValue<number> | null {
  // Jest's Reanimated mock has no makeMutable: blocks fall back to their own value there
  if (typeof makeMutable !== 'function') return null;
  if (!sharedPulse) sharedPulse = makeMutable(REST_OPACITY);
  return sharedPulse;
}

function acquirePulse() {
  const pulse = getSharedPulse();
  if (!pulse) return;
  blocks += 1;
  if (blocks === 1) {
    pulse.value = withRepeat(
      withTiming(1, { duration: MotionDurations.pulse, easing: MotionCurves.easeInOut }),
      -1,
      true
    );
  }
}

function releasePulse() {
  if (!sharedPulse) return;
  blocks -= 1;
  if (blocks <= 0) {
    blocks = 0;
    cancelAnimation(sharedPulse);
    sharedPulse.value = REST_OPACITY;
  }
}

export interface SkeletonProps {
  width?: number | `${number}%`;
  height: number;
  radius?: number;
  style?: StyleProp<ViewStyle>;
}

export const Skeleton: React.FC<SkeletonProps> = ({
  width = '100%',
  height,
  radius = ControlRadii.card,
  style,
}) => {
  const reducedMotion = useReducedMotionPref();
  const local = useSharedValue(REST_OPACITY);
  const opacity = getSharedPulse() ?? local;

  useEffect(() => {
    if (reducedMotion) return;
    if (getSharedPulse()) {
      acquirePulse();
      return releasePulse;
    }
    local.value = withRepeat(
      withTiming(1, { duration: MotionDurations.pulse, easing: MotionCurves.easeInOut }),
      -1,
      true
    );
    return () => cancelAnimation(local);
  }, [local, reducedMotion]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: reducedMotion ? 0.75 : opacity.value,
  }));

  return (
    <Animated.View
      style={[styles.block, { width, height, borderRadius: radius }, animStyle, style]}
    />
  );
};

const styles = StyleSheet.create({
  block: {
    backgroundColor: Colors.surfaceInset,
  },
});
