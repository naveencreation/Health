import React, { useEffect, useMemo } from 'react';
import { View, Text, StyleSheet, Pressable, StyleProp, ViewStyle } from 'react-native';
import Svg, { Circle, Line, Defs, LinearGradient, Stop } from 'react-native-svg';
import Animated, { useSharedValue, useAnimatedProps, withTiming } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { useReducedMotionPref } from '@/components/motion/useReducedMotionPref';
import { MotionCurves, MotionDurations } from '@/theme/motion';
import { NumberRoll } from '@/components/motion/NumberRoll';
import { useCompletionPulse } from '@/components/motion/useCompletionPulse';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

// Geometry of the 270-degree instrument gauge (starts bottom-left at 135 degrees, ends bottom-right)
export const GAUGE_CANVAS_SIZE = 300;
const CX = GAUGE_CANVAS_SIZE / 2;
const CY = 138;
const RADIUS = 120;
const STROKE_WIDTH = 26;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const TOTAL_ARC_LENGTH = 0.75 * CIRCUMFERENCE;
const GLOW_RADIUS = RADIUS + STROKE_WIDTH / 2;
const NUM_TICKS = 15;
const TICK_R_OUTER = 94;
const TICK_LENGTH = 7;

export interface RadialGaugeReadout {
  /** Big number, e.g. "1,200" */
  value: string;
  /** Goal line, e.g. "/2,500 mL" */
  goal: string;
  goalAccessibilityLabel: string;
  /** Distance of the readout from the top of the canvas */
  top: number;
  valueFontSize: number;
  valueLineHeight: number;
  goalFontSize: number;
  goalLineHeight: number;
}

export interface RadialGaugeCenter {
  /** Placement and size of the tappable centre graphic */
  top: number;
  width: number;
  height: number;
  onPress: () => void;
  accessibilityLabel: string;
  children: React.ReactNode;
}

export interface RadialGaugeProps {
  /** Progress is value / max, clamped to 0..1 */
  value: number;
  max: number;
  /** Arc gradient: starts at `from` (bottom-left) and ends at `to` */
  gradient: { id: string; from: string; to: string };
  readout: RadialGaugeReadout;
  center: RadialGaugeCenter;
  onPressGoal?: () => void;
  /** Colour of the unfilled arc (defaults to the neutral inset surface) */
  trackColor?: string;
  /** When this changes (for example the selected date) a complete gauge never pulses. */
  resetKey?: string | number;
  style?: StyleProp<ViewStyle>;
}

/** The 270-degree progress dial shared by the water and step trackers. */
export const RadialGauge: React.FC<RadialGaugeProps> = ({
  value,
  max,
  gradient,
  readout,
  center,
  onPressGoal,
  trackColor = Colors.surfaceInset,
  resetKey,
  style,
}) => {
  const targetProgress = Math.min(1, Math.max(0, value / Math.max(1, max)));
  const animatedProgress = useSharedValue(targetProgress);
  const isReducedMotion = useReducedMotionPref();
  const glow = useCompletionPulse(targetProgress, resetKey);

  useEffect(() => {
    animatedProgress.value = isReducedMotion
      ? targetProgress
      : withTiming(targetProgress, {
          duration: MotionDurations.fill,
          easing: MotionCurves.decelerate,
        });
  }, [targetProgress, animatedProgress, isReducedMotion]);

  const animatedArcProps = useAnimatedProps(() => {
    'worklet';
    const progress = animatedProgress.value;
    return {
      strokeDashoffset: CIRCUMFERENCE - progress * TOTAL_ARC_LENGTH,
      // Fades in over the first 2% so the round cap never pops
      opacity: Math.min(1, progress / 0.02),
    };
  });

  const ticks = useMemo(() => {
    const stepAngleDeg = 270 / (NUM_TICKS - 1);
    return Array.from({ length: NUM_TICKS }, (_, i) => {
      const angleRad = ((135 + i * stepAngleDeg) * Math.PI) / 180;
      const cos = Math.cos(angleRad);
      const sin = Math.sin(angleRad);
      return {
        id: `tick_${i}`,
        x1: CX + TICK_R_OUTER * cos,
        y1: CY + TICK_R_OUTER * sin,
        x2: CX + (TICK_R_OUTER - TICK_LENGTH) * cos,
        y2: CY + (TICK_R_OUTER - TICK_LENGTH) * sin,
      };
    });
  }, []);

  return (
    <View style={[styles.rootContainer, style]}>
      <Animated.View
        pointerEvents="none"
        style={[styles.glow, { backgroundColor: gradient.from }, glow]}
      />
      <Svg width={GAUGE_CANVAS_SIZE} height={GAUGE_CANVAS_SIZE} style={styles.svgCanvas}>
        <Defs>
          <LinearGradient id={gradient.id} x1="0" y1="1" x2="1" y2="0">
            <Stop offset="0" stopColor={gradient.from} />
            <Stop offset="1" stopColor={gradient.to} />
          </LinearGradient>
        </Defs>

        {/* Bezel shadow under the track */}
        <Circle
          cx={CX}
          cy={CY + 3}
          r={RADIUS}
          stroke="rgba(15, 23, 42, 0.05)"
          strokeWidth={STROKE_WIDTH + 3}
          strokeDasharray={`${TOTAL_ARC_LENGTH} ${CIRCUMFERENCE}`}
          strokeDashoffset={0}
          strokeLinecap="round"
          fill="none"
          transform={`rotate(135 ${CX} ${CY + 3})`}
        />

        <Circle
          cx={CX}
          cy={CY}
          r={RADIUS}
          stroke={trackColor}
          strokeWidth={STROKE_WIDTH}
          strokeDasharray={`${TOTAL_ARC_LENGTH} ${CIRCUMFERENCE}`}
          strokeDashoffset={0}
          strokeLinecap="round"
          fill="none"
          transform={`rotate(135 ${CX} ${CY})`}
        />

        {ticks.map(t => (
          <Line
            key={t.id}
            x1={t.x1}
            y1={t.y1}
            x2={t.x2}
            y2={t.y2}
            stroke="#CBD5E1"
            strokeWidth={2}
            strokeLinecap="round"
          />
        ))}

        <AnimatedCircle
          cx={CX}
          cy={CY}
          r={RADIUS}
          stroke={`url(#${gradient.id})`}
          strokeWidth={STROKE_WIDTH}
          strokeDasharray={`${CIRCUMFERENCE} ${CIRCUMFERENCE}`}
          strokeLinecap="round"
          fill="none"
          transform={`rotate(135 ${CX} ${CY})`}
          animatedProps={animatedArcProps}
        />
      </Svg>

      <Pressable
        style={[
          styles.centerPressable,
          {
            top: center.top,
            left: (GAUGE_CANVAS_SIZE - center.width) / 2,
            width: center.width,
            height: center.height,
          },
        ]}
        onPress={center.onPress}
        accessibilityRole="button"
        accessibilityLabel={center.accessibilityLabel}
      >
        {center.children}
      </Pressable>

      <View style={[styles.readoutContainer, { top: readout.top }]}>
        <NumberRoll
          value={readout.value}
          style={[
            styles.largeMetricNumber,
            { fontSize: readout.valueFontSize, lineHeight: readout.valueLineHeight },
          ]}
          numberOfLines={1}
        />

        <Pressable
          style={({ pressed }) => [styles.goalSubtitleRow, pressed && styles.goalSubtitlePressed]}
          onPress={onPressGoal}
          disabled={!onPressGoal}
          hitSlop={{ top: 12, bottom: 12, left: 14, right: 14 }}
          accessibilityRole={onPressGoal ? 'button' : 'text'}
          accessibilityLabel={readout.goalAccessibilityLabel}
          accessibilityHint={onPressGoal ? 'Opens your goals' : undefined}
        >
          <Text
            style={[
              styles.goalSubtitle,
              { fontSize: readout.goalFontSize, lineHeight: readout.goalLineHeight },
            ]}
          >
            {readout.goal}
          </Text>
          {onPressGoal && (
            <Ionicons name="pencil-outline" size={13} color="#94A3B8" style={styles.pencilIcon} />
          )}
        </Pressable>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  rootContainer: {
    width: GAUGE_CANVAS_SIZE,
    height: 268,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    alignSelf: 'center',
  },
  glow: {
    position: 'absolute',
    left: CX - GLOW_RADIUS,
    top: CY - GLOW_RADIUS,
    width: GLOW_RADIUS * 2,
    height: GLOW_RADIUS * 2,
    borderRadius: GLOW_RADIUS,
    elevation: 0,
  },
  svgCanvas: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
  centerPressable: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  readoutContainer: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 12,
    pointerEvents: 'box-none',
  },
  largeMetricNumber: {
    fontFamily: Fonts.urbanist.bold,
    color: '#0F172A',
    letterSpacing: -0.8,
    textAlign: 'center',
  },
  goalSubtitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    marginTop: 0,
  },
  goalSubtitlePressed: {
    opacity: 0.9,
  },
  goalSubtitle: {
    fontFamily: Fonts.urbanist.medium,
    color: '#64748B',
    letterSpacing: -0.2,
  },
  pencilIcon: {
    marginTop: 1,
  },
});
