import React, { useImperativeHandle, forwardRef } from 'react';
import { View, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { RadialGauge } from '@/components/common/RadialGauge';
import { Colors } from '@/theme/colors';
import { useMotionPreference } from '@/hooks/useMotionPreference';
import { MotionCurves, MotionDurations } from '@/theme/motion';
import { haptics } from '@/utils/haptics';
import { RunningShoeSvg } from './RunningShoeSvg';

export interface StepGaugeVisualizerRef {
  triggerSquish: () => void;
}

export interface StepGaugeVisualizerProps {
  currentSteps: number;
  maxSteps: number;
  activeColor?: string;
  onPressGoal?: () => void;
  /** Selected date; changing it never triggers the completion pulse. */
  resetKey?: string | number;
  style?: StyleProp<ViewStyle>;
}

const SHOE_WIDTH = 100;
const SHOE_HEIGHT = 60;
const GRADIENT_END_COLOR = '#FB923C';

export const StepGaugeVisualizer = forwardRef<StepGaugeVisualizerRef, StepGaugeVisualizerProps>(
  ({ currentSteps, maxSteps, activeColor = '#EA580C', onPressGoal, resetKey, style }, ref) => {
    const shoeScale = useSharedValue(1);
    const reducedMotion = useMotionPreference();

    const triggerSquish = () => {
      if (!reducedMotion)
        shoeScale.value = withSequence(
          withTiming(0.97, { duration: MotionDurations.instant, easing: MotionCurves.easeOut }),
          withTiming(1, { duration: MotionDurations.instant, easing: MotionCurves.easeOut })
        );
      haptics.impactLight();
    };

    useImperativeHandle(ref, () => ({
      triggerSquish,
    }));

    const animatedShoeStyle = useAnimatedStyle(() => ({
      transform: [{ scale: shoeScale.value }],
    }));

    return (
      <RadialGauge
        value={currentSteps}
        max={maxSteps}
        trackColor={Colors.stepsTrack}
        gradient={{ id: 'stepProgressGrad', from: activeColor, to: GRADIENT_END_COLOR }}
        readout={{
          value: currentSteps.toLocaleString(),
          goal: `/${maxSteps.toLocaleString()} steps`,
          goalAccessibilityLabel: `Daily step goal ${maxSteps.toLocaleString()} steps${onPressGoal ? ', tap to edit' : ''}`,
          top: 184,
          valueFontSize: 38,
          valueLineHeight: 44,
          goalFontSize: 14,
          goalLineHeight: 18,
        }}
        center={{
          top: 88,
          width: SHOE_WIDTH,
          height: SHOE_HEIGHT,
          onPress: triggerSquish,
          accessibilityLabel: 'Athletic shoe. Tap for motion feedback',
          children: (
            <Animated.View style={[styles.shoeContainer, animatedShoeStyle]}>
              <View style={styles.haloRing} />
              <RunningShoeSvg width={SHOE_WIDTH} height={SHOE_HEIGHT} primaryColor={activeColor} />
            </Animated.View>
          ),
        }}
        onPressGoal={onPressGoal}
        resetKey={resetKey}
        style={style}
      />
    );
  }
);
StepGaugeVisualizer.displayName = 'StepGaugeVisualizer';

const styles = StyleSheet.create({
  shoeContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  haloRing: {
    position: 'absolute',
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: 'rgba(234, 88, 12, 0.08)',
    top: -12,
  },
});
