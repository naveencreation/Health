import React, { useEffect, useState } from 'react';
import { LayoutChangeEvent, StyleSheet, Text, View } from 'react-native';
import Svg, { Line, Rect } from 'react-native-svg';
import Animated, {
  useAnimatedProps,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { useReducedMotionPref } from '@/components/motion';
import { MotionCurves, MotionDurations } from '@/theme/motion';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { axisLabelIndices } from '../services/volumeRanges';

export interface TrainingBarDatum {
  key: string;
  label: string;
  value: number;
  /** Bars at or above the goal are drawn solid; others lighter. Omit for a single colour. */
  reachedGoal?: boolean;
}

export interface TrainingBarChartProps {
  data: TrainingBarDatum[];
  /** Formats the value labels and the top axis tick. */
  formatValue: (v: number) => string;
  /** Optional dashed goal reference line, in the same unit as `value`. */
  goal?: number;
  height?: number;
  accessibilityLabel: string;
  testID?: string;
}

const Y_GUTTER = 36;
const X_LABEL_H = 18;
const TOP_PAD = 18;
const MAX_BAR_W = 26;
const MAX_X_LABELS = 6;
/** M21: bars grow over 400 ms, 20 ms apart, on first view only. */
const GROW_MS = MotionDurations.grow;
const GROW_STAGGER_MS = 20;

const AnimatedRect = Animated.createAnimatedComponent(Rect);

interface BarProps {
  index: number;
  x: number;
  baseY: number;
  width: number;
  height: number;
  fill: string;
  animate: boolean;
}

/** One bar. Grows from its baseline when `animate` is true at mount; otherwise it is static. */
const GrowBar = React.memo(function GrowBar({
  index,
  x,
  baseY,
  width,
  height,
  fill,
  animate,
}: BarProps) {
  const p = useSharedValue(animate ? 0 : 1);
  useEffect(() => {
    if (!animate) return;
    p.value = withDelay(
      index * GROW_STAGGER_MS,
      withTiming(1, { duration: GROW_MS, easing: MotionCurves.decelerate })
    );
    // First view only: the flag is frozen by the parent after its first render
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const animatedProps = useAnimatedProps(() => ({
    y: baseY - height * p.value,
    height: height * p.value,
  }));
  return (
    <AnimatedRect
      x={x}
      y={baseY - height}
      width={width}
      height={height}
      rx={4}
      fill={fill}
      animatedProps={animatedProps}
    />
  );
});

/**
 * Compact bar chart for the Strength screen: dashed 4,4 gridlines, an optional dashed 6,5 goal
 * line, 11 px axis labels, and value labels for the highest and latest bars only so labels never
 * overlap. All colours come from tokens.
 */
export const TrainingBarChart: React.FC<TrainingBarChartProps> = ({
  data,
  formatValue,
  goal,
  height = 120,
  accessibilityLabel,
  testID,
}) => {
  // Nothing is drawn until the real width is known, so bars never shift sideways while growing
  const [measuredWidth, setWidth] = useState<number | null>(null);
  const width = measuredWidth ?? 300;
  const reduced = useReducedMotionPref();
  // Only the bars present at first mount animate; bars added later (a new range) appear instantly
  const [firstKeys] = useState(() => new Set(data.map(d => d.key)));
  const onLayout = (e: LayoutChangeEvent) => {
    const w = Math.round(e.nativeEvent.layout.width);
    if (w > 0 && w !== measuredWidth) setWidth(w);
  };

  const plotW = Math.max(40, width - Y_GUTTER);
  const plotH = height - TOP_PAD;
  const max = Math.max(1, goal ?? 0, ...data.map(d => d.value));
  const slot = plotW / Math.max(1, data.length);
  const barW = Math.min(MAX_BAR_W, slot * 0.62);
  const y = (v: number) => TOP_PAD + plotH - (v / max) * plotH;

  const maxIdx = data.reduce((best, d, i) => (d.value > (data[best]?.value ?? -1) ? i : best), 0);
  const lastIdx = data.length - 1;
  const valueLabelIdx = new Set<number>();
  if (data[maxIdx]?.value > 0) valueLabelIdx.add(maxIdx);
  // The latest bar gets a label too, unless it would sit right next to the max label
  if (lastIdx >= 0 && data[lastIdx].value > 0 && Math.abs(lastIdx - maxIdx) >= 3) {
    valueLabelIdx.add(lastIdx);
  }
  const xLabelIdx = new Set(axisLabelIndices(data.length, MAX_X_LABELS));

  return (
    <View
      onLayout={onLayout}
      style={{ height: height + X_LABEL_H }}
      accessible
      accessibilityLabel={accessibilityLabel}
      testID={testID}
    >
      {measuredWidth != null ? (
        <>
          <Svg width={width} height={height} style={styles.svg}>
            {[0, 0.5, 1].map(f => (
              <Line
                key={f}
                x1={Y_GUTTER}
                x2={width}
                y1={y(max * f)}
                y2={y(max * f)}
                stroke={Colors.chartGridDashed}
                strokeWidth={1}
                strokeDasharray="4,4"
              />
            ))}
            {goal != null && goal > 0 ? (
              <Line
                x1={Y_GUTTER}
                x2={width}
                y1={y(goal)}
                y2={y(goal)}
                stroke={Colors.training}
                strokeOpacity={0.6}
                strokeWidth={1}
                strokeDasharray="6,5"
              />
            ) : null}
            {data.map((d, i) => {
              const h = d.value > 0 ? Math.max(4, (d.value / max) * plotH) : 3;
              const solid = d.value > 0 && d.reachedGoal !== false;
              return (
                <GrowBar
                  key={d.key}
                  index={i}
                  animate={!reduced && firstKeys.has(d.key)}
                  x={Y_GUTTER + i * slot + (slot - barW) / 2}
                  baseY={TOP_PAD + plotH}
                  width={barW}
                  height={h}
                  fill={
                    d.value === 0
                      ? Colors.trainingTrack
                      : solid
                        ? Colors.training
                        : Colors.trainingBorder
                  }
                />
              );
            })}
          </Svg>

          <Text style={[styles.axis, styles.axisTop]}>{formatValue(max)}</Text>
          <Text style={[styles.axis, { top: TOP_PAD + plotH - 7 }]}>0</Text>

          {data.map((d, i) =>
            valueLabelIdx.has(i) ? (
              <Text
                key={`v-${d.key}`}
                style={[
                  styles.valueLabel,
                  {
                    left: Y_GUTTER + i * slot + slot / 2 - 28,
                    top: y(d.value) - 16,
                  },
                ]}
              >
                {formatValue(d.value)}
              </Text>
            ) : null
          )}

          {data.map((d, i) =>
            xLabelIdx.has(i) ? (
              <Text
                key={`x-${d.key}`}
                numberOfLines={1}
                style={[
                  styles.xLabel,
                  { left: Y_GUTTER + i * slot + slot / 2 - 30, top: height + 2 },
                ]}
              >
                {d.label}
              </Text>
            ) : null
          )}
        </>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  svg: { position: 'absolute', left: 0, top: 0 },
  axis: {
    position: 'absolute',
    left: 0,
    width: Y_GUTTER - 6,
    textAlign: 'right',
    fontFamily: Fonts.urbanist.medium,
    fontSize: 11,
    color: Colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  axisTop: { top: TOP_PAD - 7 },
  valueLabel: {
    position: 'absolute',
    width: 56,
    textAlign: 'center',
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 11,
    color: Colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  xLabel: {
    position: 'absolute',
    width: 60,
    textAlign: 'center',
    fontFamily: Fonts.urbanist.medium,
    fontSize: 11,
    color: Colors.textMuted,
  },
});
