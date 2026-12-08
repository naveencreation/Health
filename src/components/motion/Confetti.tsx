import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import { Colors } from '@/theme/colors';
import { MotionDurations } from '@/theme/motion';
import { ConfettiParticle, confettiParticles } from './logic';
import { useReducedMotionPref } from './useReducedMotionPref';

export interface ConfettiProps {
  /** Counter: a burst plays each time this changes to a new non-zero value (0 = idle). */
  trigger: number;
  /** Burst origin in the overlay's coordinates. Defaults to the horizontal centre, 1/3 down. */
  origin?: { x: number; y: number };
  count?: number;
  colors?: string[];
  onDone?: () => void;
}

const DEFAULT_COLORS = [
  Colors.training,
  Colors.trainingSecondary,
  Colors.primary,
  Colors.warning,
  Colors.success,
];

const GRAVITY = 90;

function Particle({
  p,
  progress,
  color,
}: {
  p: ConfettiParticle;
  progress: { value: number };
  color: string;
}) {
  const style = useAnimatedStyle(() => {
    const t = progress.value;
    return {
      opacity: t < 0.65 ? 1 : Math.max(0, 1 - (t - 0.65) / 0.35),
      transform: [
        { translateX: Math.cos(p.angle) * p.distance * t },
        { translateY: Math.sin(p.angle) * p.distance * t + GRAVITY * t * t },
        { rotate: `${p.rotation * t}deg` },
      ],
    };
  });
  return (
    <Animated.View
      style={[
        styles.particle,
        { width: p.size, height: p.size * 0.6, backgroundColor: color, elevation: 0 },
        style,
      ]}
    />
  );
}

/** M17 large: one burst of ~24 particles over 900 ms. Renders nothing under reduced motion. */
export const Confetti = React.memo(function Confetti({
  trigger,
  origin,
  count = 24,
  colors = DEFAULT_COLORS,
  onDone,
}: ConfettiProps) {
  const reduced = useReducedMotionPref();
  const progress = useSharedValue(0);
  // The trigger value whose burst has finished playing
  const [doneFor, setDoneFor] = useState(0);
  const particles = useMemo(() => confettiParticles(count, colors.length), [count, colors.length]);

  useEffect(() => {
    if (!trigger || reduced) return;
    progress.value = 0;
    progress.value = withTiming(1, {
      duration: MotionDurations.celebrate,
      easing: Easing.out(Easing.quad),
    });
    const t = setTimeout(() => {
      setDoneFor(trigger);
      onDone?.();
    }, MotionDurations.celebrate);
    return () => clearTimeout(t);
    // onDone is intentionally not a dependency: a new callback must not restart the burst
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trigger, reduced, progress]);

  if (reduced || !trigger || doneFor === trigger) return null;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} testID="confetti-overlay">
      <View
        style={[styles.origin, origin ? { left: origin.x, top: origin.y } : styles.originDefault]}
      >
        {particles.map((p, i) => (
          <Particle
            key={i}
            p={p}
            progress={progress}
            color={colors[p.colorIndex] ?? Colors.training}
          />
        ))}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  origin: { position: 'absolute', width: 0, height: 0 },
  originDefault: { left: '50%', top: '33%' },
  particle: { position: 'absolute', borderRadius: 1.5 },
});
