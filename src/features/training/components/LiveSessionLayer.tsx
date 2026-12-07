import React, { useEffect, useState } from 'react';
import { StyleSheet, useWindowDimensions } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useKeepAwake } from 'expo-keep-awake';
import { Colors } from '@/theme/colors';
import { MotionCurves, MotionDurations } from '@/theme/motion';
import { useBackHandler } from '@/navigation/OverlayContext';
import { useMotionPreference } from '@/hooks/useMotionPreference';
import { useTraining } from '../hooks/useTraining';
import { useTrainingSession } from '../hooks/useTrainingSession';
import { LiveSessionScreen } from '../screens/LiveSessionScreen';
import { WorkoutCompleteScreen } from '../screens/WorkoutCompleteScreen';

const KeepAwakeGuard: React.FC = () => {
  useKeepAwake('calorify-live-workout');
  return null;
};

/**
 * Full-screen layer hosting either the expanded `LiveSessionScreen` or `WorkoutCompleteScreen`.
 * Slides up on expand and down on minimise (opacity only under reduced motion).
 * Automatically activates `expo-keep-awake` only while expanded AND `settings.keepScreenOn` is true.
 */
export const LiveSessionLayer: React.FC = () => {
  const { settings } = useTraining();
  const { draft, isExpanded, completedSummary, minimize, clearCompletedSummary } =
    useTrainingSession();
  const reducedMotion = useMotionPreference();
  const { height: screenHeight } = useWindowDimensions();

  const wanted = Boolean((draft && isExpanded) || completedSummary);
  // Stay mounted through the exit animation so minimise slides down instead of vanishing.
  const [mounted, setMounted] = useState(wanted);
  const progress = useSharedValue(wanted ? 1 : 0);

  useBackHandler(wanted, () => {
    if (completedSummary) {
      clearCompletedSummary();
      return true;
    }
    if (isExpanded) {
      minimize();
      return true;
    }
    return false;
  });

  useEffect(() => {
    if (wanted) {
      setMounted(true);
      progress.value = withTiming(1, {
        duration: MotionDurations.sheet,
        easing: MotionCurves.decelerate,
      });
      return;
    }
    progress.value = withTiming(0, {
      duration: MotionDurations.sheet,
      easing: MotionCurves.easeIn,
    });
    const id = setTimeout(() => setMounted(false), MotionDurations.sheet);
    return () => clearTimeout(id);
  }, [wanted, progress]);

  const layerStyle = useAnimatedStyle(() =>
    reducedMotion
      ? { opacity: progress.value }
      : { opacity: 1, transform: [{ translateY: (1 - progress.value) * screenHeight }] }
  );

  if (!wanted && !mounted) return null;

  return (
    <Animated.View
      style={[styles.layer, layerStyle]}
      pointerEvents={wanted ? 'auto' : 'none'}
      testID="live-session-layer"
    >
      {isExpanded && draft && settings.keepScreenOn ? <KeepAwakeGuard /> : null}
      {completedSummary ? <WorkoutCompleteScreen /> : draft ? <LiveSessionScreen /> : null}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  layer: {
    ...StyleSheet.absoluteFill,
    backgroundColor: Colors.background,
    zIndex: 80,
  },
});
