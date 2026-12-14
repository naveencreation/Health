import React, { useEffect, useRef, useCallback } from 'react';
import { StyleSheet, Platform, ViewStyle, StyleProp, AccessibilityInfo } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  runOnJS,
} from 'react-native-reanimated';
import { Colors } from '@/theme/colors';
import { MotionDurations, MotionCurves } from '@/theme/motion';

export interface SlideInSubScreenProps {
  children: React.ReactNode;
  isClosing: boolean;
  onClosed: () => void;
  screenWidth: number;
  zIndex?: number;
  style?: StyleProp<ViewStyle>;
}

export const SlideInSubScreen: React.FC<SlideInSubScreenProps> = ({
  children,
  isClosing,
  onClosed,
  screenWidth,
  zIndex = 100,
  style,
}) => {
  const translateX = useSharedValue(screenWidth);
  // Latest onClosed without restarting the close animation when the parent re-renders
  const onClosedRef = useRef(onClosed);
  onClosedRef.current = onClosed;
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

  useEffect(() => {
    if (isClosingRef.current) return;
    let isMounted = true;
    const slideIn = () => {
      translateX.value = withTiming(0, {
        duration: MotionDurations.screen,
        easing: MotionCurves.easeOut,
      });
    };
    AccessibilityInfo.isReduceMotionEnabled()
      .then(reduced => {
        if (!isMounted) return;
        if (reduced) {
          translateX.value = 0;
        } else {
          slideIn();
        }
      })
      .catch(() => {
        if (isMounted) slideIn();
      });

    return () => {
      isMounted = false;
    };
  }, [screenWidth, translateX]);

  useEffect(() => {
    if (!isClosing) {
      // Re-opened while closing: slide back in
      if (wasClosingRef.current) {
        wasClosingRef.current = false;
        const runId = ++closeRunRef.current;
        const resume = (reduced: boolean) => {
          if (isClosingRef.current || runId !== closeRunRef.current) return;
          translateX.value = reduced
            ? 0
            : withTiming(0, {
                duration: MotionDurations.screen,
                easing: MotionCurves.easeOut,
              });
        };
        AccessibilityInfo.isReduceMotionEnabled()
          .then(resume)
          .catch(() => resume(true));
      }
      return;
    }
    wasClosingRef.current = true;
    const runId = ++closeRunRef.current;
    const slideOut = () => {
      translateX.value = withTiming(
        screenWidth,
        { duration: MotionDurations.emphasized, easing: MotionCurves.easeIn },
        () => {
          runOnJS(handleCloseEnd)(runId);
        }
      );
    };
    // Re-opened (or restarted) before the reduce-motion lookup resolved: nothing left to slide out
    const isCurrentRun = () => isClosingRef.current && runId === closeRunRef.current;
    AccessibilityInfo.isReduceMotionEnabled()
      .then(reduced => {
        if (!isCurrentRun()) return;
        if (reduced) {
          translateX.value = screenWidth;
          handleCloseEnd(runId);
        } else {
          slideOut();
        }
      })
      .catch(() => {
        if (isCurrentRun()) slideOut();
      });
  }, [isClosing, screenWidth, translateX, handleCloseEnd]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  return (
    <Animated.View style={[styles.subScreenContainer, { zIndex }, animatedStyle, style]}>
      {children}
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
          shadowColor: Colors.shadowColor,
          shadowOffset: { width: -3, height: 0 },
          shadowOpacity: 0.06,
          shadowRadius: 8,
        }
      : {}),
  },
});
