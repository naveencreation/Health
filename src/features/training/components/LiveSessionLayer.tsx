import React, { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions } from 'react-native';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useKeepAwake } from 'expo-keep-awake';
import { Colors } from '@/theme/colors';
import { Enter, MotionCurves, MotionDurations } from '@/theme/motion';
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
  // The heavy screens mount once the slide has finished; a layer that opens already shown (restored
  // session) has no slide to wait for. Until then the sheet is just the empty background.
  const [bodyReady, setBodyReady] = useState(wanted);
  const wantedRef = useRef(wanted);
  useEffect(() => {
    wantedRef.current = wanted;
  }, [wanted]);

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

  const finishEnter = useCallback(() => setBodyReady(true), []);
  const finishExit = useCallback(() => {
    if (wantedRef.current) return;
    setMounted(false);
    setBodyReady(false);
  }, []);

  useEffect(() => {
    if (wanted) {
      setMounted(true);
      progress.value = withTiming(
        1,
        { duration: MotionDurations.sheet, easing: MotionCurves.decelerate },
        finished => {
          if (finished) runOnJS(finishEnter)();
        }
      );
      return;
    }
    progress.value = withTiming(
      0,
      { duration: MotionDurations.sheet, easing: MotionCurves.easeIn },
      finished => {
        if (finished) runOnJS(finishExit)();
      }
    );
  }, [wanted, progress, finishEnter, finishExit]);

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
      {bodyReady ? (
        <Animated.View
          key={completedSummary ? 'summary' : 'live'}
          style={styles.body}
          entering={Enter.fade(MotionDurations.standard)}
        >
          {completedSummary ? <WorkoutCompleteScreen /> : draft ? <LiveSessionScreen /> : null}
        </Animated.View>
      ) : null}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  body: { flex: 1 },
  layer: {
    ...StyleSheet.absoluteFill,
    backgroundColor: Colors.background,
    zIndex: 80,
  },
});
