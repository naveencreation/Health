import React, { useRef, useImperativeHandle, forwardRef } from 'react';
import { StyleProp, ViewStyle } from 'react-native';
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
import { fmtInt } from '@/utils/format';
import { DropletVisualizer, DropletVisualizerRef } from './DropletVisualizer';

export interface WaterGaugeVisualizerRef {
  triggerSlosh: (direction?: 'up' | 'down' | 'mount') => void;
}

export interface WaterGaugeVisualizerProps {
  currentWater: number;
  maxWater: number;
  activeColor?: string;
  onPressGoal?: () => void;
  /** Selected date; changing it never triggers the completion pulse. */
  resetKey?: string | number;
  style?: StyleProp<ViewStyle>;
}

const DROPLET_WIDTH = 98;
const DROPLET_HEIGHT = 122;
const GRADIENT_END_COLOR = '#38BDF8';

export const WaterGaugeVisualizer = forwardRef<WaterGaugeVisualizerRef, WaterGaugeVisualizerProps>(
  ({ currentWater, maxWater, activeColor = '#2196F3', onPressGoal, resetKey, style }, ref) => {
    const dropletRef = useRef<DropletVisualizerRef>(null);

    useImperativeHandle(ref, () => ({
      triggerSlosh: dir => dropletRef.current?.triggerSlosh(dir),
    }));

    // Tap squish with a slosh
    const dropletScale = useSharedValue(1);
    const reducedMotion = useMotionPreference();

    const handleDropletPress = () => {
      if (!reducedMotion)
        dropletScale.value = withSequence(
          withTiming(0.97, { duration: MotionDurations.instant, easing: MotionCurves.easeOut }),
          withTiming(1, { duration: MotionDurations.instant, easing: MotionCurves.easeOut })
        );
      dropletRef.current?.triggerSlosh('up');
    };

    const animatedDropletStyle = useAnimatedStyle(() => ({
      transform: [{ scale: dropletScale.value }],
    }));

    return (
      <RadialGauge
        value={currentWater}
        max={maxWater}
        trackColor={Colors.waterTrack}
        gradient={{ id: 'gaugeProgressGrad', from: activeColor, to: GRADIENT_END_COLOR }}
        readout={{
          value: fmtInt(currentWater),
          goal: `/${fmtInt(maxWater)} mL`,
          goalAccessibilityLabel: `Daily goal ${fmtInt(maxWater)} mL, tap to edit`,
          top: 190,
          valueFontSize: 42,
          valueLineHeight: 46,
          goalFontSize: 15,
          goalLineHeight: 20,
        }}
        center={{
          top: 58,
          width: DROPLET_WIDTH,
          height: DROPLET_HEIGHT,
          onPress: handleDropletPress,
          accessibilityLabel: 'Water level',
          children: (
            <Animated.View style={animatedDropletStyle}>
              <DropletVisualizer
                ref={dropletRef}
                currentWater={currentWater}
                maxWater={maxWater}
                width={DROPLET_WIDTH}
                height={DROPLET_HEIGHT}
                showHalo={true}
                resetKey={resetKey}
              />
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
WaterGaugeVisualizer.displayName = 'WaterGaugeVisualizer';
