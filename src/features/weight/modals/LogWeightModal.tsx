import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { Colors } from '@/theme/colors';
import { MotionCurves, MotionDurations } from '@/theme/motion';
import { useReducedMotionPref } from '@/components/motion/useReducedMotionPref';
import { LogWeightScreen, LogWeightScreenProps } from '../screens/LogWeightScreen';

export interface LogWeightModalProps extends Omit<LogWeightScreenProps, 'onClose'> {
  visible: boolean;
  onClose: () => void;
}

/**
 * Near full-height sheet. The scrim fades on its own while the sheet slides (it does not ride up
 * with it as it did inside a sliding RN Modal), and the Modal stays mounted until the exit ends.
 */
export const LogWeightModal: React.FC<LogWeightModalProps> = ({
  visible,
  initialWeight,
  initialNote,
  targetDate,
  targetEntryId,
  onDelete,
  onClose,
}) => {
  const { height: windowHeight } = useWindowDimensions();
  const reduced = useReducedMotionPref();
  const [mounted, setMounted] = useState(visible);
  // Mounted in the render that asks for it, so the first frame is already on screen
  if (visible && !mounted) setMounted(true);
  const progress = useSharedValue(0);
  const visibleRef = useRef(visible);
  visibleRef.current = visible;

  const finishExit = useCallback(() => {
    if (!visibleRef.current) setMounted(false);
  }, []);

  useEffect(() => {
    if (visible) {
      progress.set(
        withTiming(1, {
          duration: reduced ? MotionDurations.micro : MotionDurations.sheet,
          easing: MotionCurves.decelerate,
        })
      );
      return;
    }
    progress.set(
      withTiming(
        0,
        {
          duration: reduced ? MotionDurations.instant : MotionDurations.emphasized,
          easing: MotionCurves.easeIn,
        },
        finished => {
          if (finished) runOnJS(finishExit)();
        }
      )
    );
  }, [visible, reduced, progress, finishExit]);

  const scrimStyle = useAnimatedStyle(() => ({ opacity: progress.value }));
  const sheetStyle = useAnimatedStyle(() => ({
    opacity: reduced ? progress.value : 1,
    transform: [{ translateY: reduced ? 0 : (1 - progress.value) * windowHeight }],
  }));

  return (
    <Modal
      visible={visible || mounted}
      transparent
      statusBarTranslucent
      animationType="none"
      onRequestClose={onClose}
    >
      <View style={styles.root} pointerEvents={visible ? 'auto' : 'none'}>
        <Animated.View style={[styles.scrim, scrimStyle]} pointerEvents="none" />
        <Pressable
          style={styles.scrimTap}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close"
        />
        <Animated.View style={[styles.sheet, sheetStyle]}>
          <LogWeightScreen
            initialWeight={initialWeight}
            initialNote={initialNote}
            targetDate={targetDate}
            targetEntryId={targetEntryId}
            onDelete={onDelete}
            onClose={onClose}
          />
        </Animated.View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  scrim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: Colors.overlayScrim,
  },
  scrimTap: {
    height: 32,
  },
  sheet: {
    flex: 1,
    backgroundColor: Colors.background,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
});
