import React, { useEffect } from 'react';
import { useMotionPreference } from '@/hooks/useMotionPreference';
import Svg, { Circle } from 'react-native-svg';
import Animated, {
  useSharedValue,
  useAnimatedProps,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import { Colors } from '@/theme/colors';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/** Module-level so the default is referentially stable across renders (effect dep). */
const DEFAULT_EASING = Easing.out(Easing.cubic);

interface AnimatedSvgRingProps {
  size: number;
  strokeWidth: number;
  progress: number; // 0 to 1
  strokeColor: string;
  backgroundColor?: string;
  duration?: number;
  /** Easing curve; defaults to cubic ease-out. */
  easing?: (t: number) => number;
}

export const AnimatedSvgRing: React.FC<AnimatedSvgRingProps> = ({
  size,
  strokeWidth,
  progress,
  strokeColor,
  backgroundColor = Colors.border,
  duration = 450,
  easing = DEFAULT_EASING,
}) => {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clampedProgress = Math.max(0, Math.min(1, progress));
  const targetOffset = circumference * (1 - clampedProgress);

  const animatedOffset = useSharedValue(targetOffset);
  const isReducedMotion = useMotionPreference();

  useEffect(() => {
    if (isReducedMotion) {
      animatedOffset.value = targetOffset;
      return;
    }

    animatedOffset.value = withTiming(targetOffset, {
      duration,
      easing,
    });
  }, [targetOffset, duration, easing, animatedOffset, isReducedMotion]);

  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: animatedOffset.value,
  }));

  return (
    <Svg width={size} height={size}>
      <Circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        stroke={backgroundColor}
        strokeWidth={strokeWidth}
        fill="none"
      />
      <AnimatedCircle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        stroke={strokeColor}
        strokeWidth={strokeWidth}
        strokeDasharray={`${circumference} ${circumference}`}
        strokeLinecap="round"
        fill="none"
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
        animatedProps={animatedProps}
      />
    </Svg>
  );
};
