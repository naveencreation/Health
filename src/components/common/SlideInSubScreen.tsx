import React, {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { StyleSheet, Platform, ViewStyle, StyleProp } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  runOnJS,
} from 'react-native-reanimated';
import { Colors } from '@/theme/colors';
import { MotionDurations, MotionCurves } from '@/theme/motion';
import { useReducedMotionPref } from '@/components/motion/useReducedMotionPref';

export interface SlideInSubScreenProps {
  children: React.ReactNode;
  isClosing: boolean;
  onClosed: () => void;
  /** Fires once, when the slide-in has finished (immediately under reduced motion). */
  onOpened?: () => void;
  screenWidth: number;
  zIndex?: number;
  style?: StyleProp<ViewStyle>;
}

// Outside any SlideInSubScreen there is no transition to wait for
const OpenedContext = createContext(true);

/**
 * False while the enclosing SlideInSubScreen slides in, true once it has settled. Screens use it
 * to hold back heavy children (charts, long lists) so React does not commit them mid-slide.
 */
export function useAfterTransition(): boolean {
  return useContext(OpenedContext);
}

export interface DeferUntilOpenedProps {
  /** Rendered in place of the children during the slide-in (a skeleton, or nothing). */
  fallback?: React.ReactNode;
  children: React.ReactNode;
}

/** Renders `children` only after the enclosing SlideInSubScreen has finished sliding in. */
export const DeferUntilOpened: React.FC<DeferUntilOpenedProps> = ({
  fallback = null,
  children,
}) => {
  const opened = useAfterTransition();
  return <>{opened ? children : fallback}</>;
};

export const SlideInSubScreen: React.FC<SlideInSubScreenProps> = ({
  children,
  isClosing,
  onClosed,
  onOpened,
  screenWidth,
  zIndex = 100,
  style,
}) => {
  const reduced = useReducedMotionPref();
  const translateX = useSharedValue(screenWidth);
  const [opened, setOpened] = useState(false);
  const openedRef = useRef(false);
  // Latest callbacks without restarting an animation when the parent re-renders
  const onClosedRef = useRef(onClosed);
  onClosedRef.current = onClosed;
  const onOpenedRef = useRef(onOpened);
  onOpenedRef.current = onOpened;
  // Latest isClosing for animation callbacks, which run after the render that started them
  const isClosingRef = useRef(isClosing);
  isClosingRef.current = isClosing;
  const wasClosingRef = useRef(false);
  // Identifies the latest close run, so a run replaced by a restart (new screenWidth) stays silent
  const closeRunRef = useRef(0);
  // An interrupted close still ends the screen; only a re-open (isClosing back to false) or a
  // newer close run cancels it
  const handleCloseEnd = useCallback((runId: number) => {
    if (isClosingRef.current && runId === closeRunRef.current) onClosedRef.current();
  }, []);

  const markOpened = useCallback(() => {
    if (openedRef.current || isClosingRef.current) return;
    openedRef.current = true;
    setOpened(true);
    onOpenedRef.current?.();
  }, []);

  // Layout effect: the first painted frame is already the start of the slide
  useLayoutEffect(() => {
    if (isClosingRef.current) return;
    if (reduced) {
      translateX.value = 0;
      markOpened();
      return;
    }
    translateX.value = withTiming(
      0,
      { duration: MotionDurations.screen, easing: MotionCurves.easeOut },
      finished => {
        if (finished) runOnJS(markOpened)();
      }
    );
    // Backstop if the completion callback never reaches JS (a cancelled run, a test renderer)
    const backstop = setTimeout(markOpened, MotionDurations.screen + 150);
    return () => clearTimeout(backstop);
  }, [screenWidth, reduced, translateX, markOpened]);

  useLayoutEffect(() => {
    if (!isClosing) {
      // Re-opened while closing: slide back in from wherever it is
      if (wasClosingRef.current) {
        wasClosingRef.current = false;
        ++closeRunRef.current;
        if (reduced) {
          translateX.value = 0;
        } else {
          translateX.value = withTiming(0, {
            duration: MotionDurations.screen,
            easing: MotionCurves.easeOut,
          });
        }
      }
      return;
    }
    wasClosingRef.current = true;
    const runId = ++closeRunRef.current;
    if (reduced) {
      translateX.value = screenWidth;
      handleCloseEnd(runId);
      return;
    }
    translateX.value = withTiming(
      screenWidth,
      { duration: MotionDurations.emphasized, easing: MotionCurves.easeIn },
      () => {
        runOnJS(handleCloseEnd)(runId);
      }
    );
  }, [isClosing, screenWidth, reduced, translateX, handleCloseEnd]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  return (
    <Animated.View style={[styles.subScreenContainer, { zIndex }, animatedStyle, style]}>
      <OpenedContext.Provider value={opened}>{children}</OpenedContext.Provider>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  subScreenContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: Colors.background,
    ...(Platform.OS !== 'android'
      ? {
          shadowColor: '#0F172A',
          shadowOffset: { width: -3, height: 0 },
          shadowOpacity: 0.06,
          shadowRadius: 8,
        }
      : {}),
  },
});
