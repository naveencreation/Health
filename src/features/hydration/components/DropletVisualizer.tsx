import React, { useEffect, useRef, useImperativeHandle, forwardRef } from 'react';
import { View, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import Svg, { Path, Defs, ClipPath, G, LinearGradient, Stop } from 'react-native-svg';
import Animated, {
  useSharedValue,
  useAnimatedProps,
  withTiming,
  withSequence,
} from 'react-native-reanimated';
import { useMotionPreference } from '@/hooks/useMotionPreference';
import { MotionCurves, MotionDurations } from '@/theme/motion';

const AnimatedG = Animated.createAnimatedComponent(G);

export const DROPLET_PATH =
  'M 50,11 C 48,13 15,50 15,75 C 15,94.3 30.7,110 50,110 C 69.3,110 85,94.3 85,75 C 85,50 52,13 50,11 Z';

export const buildWavePath = (amplitude: number): string => {
  const wavelength = 80;
  const startX = -148;
  const totalCycles = 5; // Spans from -148 to 252 (covers 0..100 viewBox cleanly)
  let d = `M ${startX},0`;

  for (let i = 0; i < totalCycles; i++) {
    const x0 = startX + i * wavelength;
    d += ` C ${x0 + 9},${(-amplitude * 0.55).toFixed(2)} ${x0 + 13},${-amplitude} ${x0 + 20},${-amplitude}`;
    d += ` C ${x0 + 27},${-amplitude} ${x0 + 31},${(-amplitude * 0.55).toFixed(2)} ${x0 + 40},0`;
    d += ` C ${x0 + 49},${(amplitude * 0.55).toFixed(2)} ${x0 + 53},${amplitude} ${x0 + 60},${amplitude}`;
    d += ` C ${x0 + 67},${amplitude} ${x0 + 71},${(amplitude * 0.55).toFixed(2)} ${x0 + 80},0`;
  }

  d += ` L ${startX + totalCycles * wavelength},140 L ${startX},140 Z`;
  return d;
};

export const FG_WAVE_PATH = buildWavePath(3.6);
export const BG_WAVE_PATH = buildWavePath(2.8);

export interface DropletVisualizerRef {
  triggerSlosh: (direction?: 'up' | 'down' | 'mount') => void;
}

export interface DropletVisualizerProps {
  currentWater: number;
  maxWater: number;
  width?: number;
  height?: number;
  showHalo?: boolean;
  /** Selected date: changing it moves the level without a slosh. */
  resetKey?: string | number;
  style?: StyleProp<ViewStyle>;
}

export const DropletVisualizer = forwardRef(function DropletVisualizer(
  {
    currentWater,
    maxWater,
    width = 76,
    height = 96,
    showHalo = false,
    resetKey,
    style,
  }: DropletVisualizerProps,
  ref: React.ForwardedRef<DropletVisualizerRef>
) {
  const calculateBaseY = (amount: number) => {
    const fraction = Math.min(1, Math.max(0, amount / Math.max(1, maxWater)));
    return 112 - fraction * 98;
  };

  const reducedMotion = useMotionPreference();
  const animatedWaterLevel = useSharedValue(calculateBaseY(currentWater));
  const fgTranslateX = useSharedValue(0);
  const bgTranslateX = useSharedValue(-40); // Resting pose: background crest peaks on the right
  const sloshBob = useSharedValue(0);

  const triggerSlosh = (direction: 'up' | 'down' | 'mount' = 'up') => {
    if (reducedMotion || direction === 'mount') return;
    const sign = direction === 'up' ? 1 : -1;
    fgTranslateX.value = withSequence(
      withTiming(sign * 4, { duration: MotionDurations.instant, easing: MotionCurves.easeOut }),
      withTiming(0, { duration: MotionDurations.standard, easing: MotionCurves.easeOut })
    );
    bgTranslateX.value = withSequence(
      withTiming(-40 - sign * 3, {
        duration: MotionDurations.instant,
        easing: MotionCurves.easeOut,
      }),
      withTiming(-40, { duration: MotionDurations.standard, easing: MotionCurves.easeOut })
    );
  };

  useImperativeHandle(ref, () => ({
    triggerSlosh,
  }));

  const isMounted = useRef(false);
  useEffect(() => {
    if (!isMounted.current) {
      isMounted.current = true;
      triggerSlosh('mount');
    }
  }, []);

  const prevWaterRef = useRef(currentWater);
  const prevTargetRef = useRef(calculateBaseY(currentWater));
  const prevKeyRef = useRef(resetKey);
  useEffect(() => {
    const target = calculateBaseY(currentWater);
    // A different day (resetKey) moves the level but never sloshes: only the user's own adds do
    const dayChanged = prevKeyRef.current !== resetKey;
    prevKeyRef.current = resetKey;
    const waterChanged = prevWaterRef.current !== currentWater;
    const direction = currentWater > prevWaterRef.current ? 'up' : 'down';
    prevWaterRef.current = currentWater;
    // The level follows every change of its target, a new goal included, so it never snaps
    // while the gauge arc glides
    if (prevTargetRef.current !== target) {
      prevTargetRef.current = target;
      animatedWaterLevel.value = reducedMotion
        ? target
        : withTiming(target, {
            duration: MotionDurations.fill,
            easing: MotionCurves.decelerate,
          });
    }
    if (waterChanged && !dayChanged) triggerSlosh(direction);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentWater, maxWater, reducedMotion, resetKey]);

  const bgAnimatedProps = useAnimatedProps(() => {
    'worklet';
    return {
      transform: [
        { translateX: bgTranslateX.value },
        { translateY: animatedWaterLevel.value - 1.2 + sloshBob.value * 0.7 },
      ],
    };
  });

  const fgAnimatedProps = useAnimatedProps(() => {
    'worklet';
    return {
      transform: [
        { translateX: fgTranslateX.value },
        { translateY: animatedWaterLevel.value + sloshBob.value },
      ],
    };
  });

  return (
    <View style={[styles.container, style]}>
      <Svg width={width} height={height} viewBox="0 0 100 120">
        <Defs>
          <ClipPath id={`dropletClip_${width}`}>
            <Path d={DROPLET_PATH} />
          </ClipPath>
          <LinearGradient id={`dropletCavityGrad_${width}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#E2E8F0" stopOpacity="0.45" />
            <Stop offset="0.3" stopColor="#F1F5F9" stopOpacity="0.2" />
            <Stop offset="0.7" stopColor="#FFFFFF" stopOpacity="0" />
          </LinearGradient>
        </Defs>

        {showHalo && (
          <Path
            d={DROPLET_PATH}
            fill="#F0F2F6"
            stroke="#F0F2F6"
            strokeWidth={14}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        )}

        <Path d={DROPLET_PATH} fill="#FAFAFC" stroke="#ECEEF2" strokeWidth={2.5} />

        <G clipPath={`url(#dropletClip_${width})`}>
          <Path d={DROPLET_PATH} fill={`url(#dropletCavityGrad_${width})`} />

          <AnimatedG animatedProps={bgAnimatedProps}>
            <Path d={BG_WAVE_PATH} fill="#0058DD" />
          </AnimatedG>

          <AnimatedG animatedProps={fgAnimatedProps}>
            <Path d={FG_WAVE_PATH} fill="#007DFE" />
          </AnimatedG>
        </G>

        <Path d={DROPLET_PATH} fill="none" stroke="rgba(255, 255, 255, 0.65)" strokeWidth={1.5} />
      </Svg>
    </View>
  );
});

DropletVisualizer.displayName = 'DropletVisualizer';

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
});
