import React, { useEffect, useMemo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Circle, ClipPath, Defs, G, Path } from 'react-native-svg';
import Animated, { useAnimatedProps, useSharedValue, withTiming } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { Colors, InsightsCategoryColors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { IconSizes } from '@/theme/icons';
import { MotionCurves, MotionDurations } from '@/theme/motion';
import { NumberRoll } from '@/components/motion/NumberRoll';
import { PressableScale } from '@/components/motion/PressableScale';
import { ProgressRing } from '@/components/motion/ProgressRing';
import { useReducedMotionPref } from '@/components/motion/useReducedMotionPref';
import { BMI_BAR_MAX, BMI_CATEGORIES, BMI_SCALE_MIN } from '@/services/domain/bmi';
import { fmtShortDate } from '@/utils/format';
import type { WeightTrendPoint } from '@/features/weight/services/weightTrend';
import { hourLabel, type HourlySteps } from './hourlySteps';

const MOVEMENT = InsightsCategoryColors.movement;
const WATER = InsightsCategoryColors.hydration;
const BODY = InsightsCategoryColors.body;

const AnimatedPath = Animated.createAnimatedComponent(Path);

const formatPercent = (n: number) => `${n}%`;

const HIT = { top: 8, bottom: 8, left: 8, right: 8 } as const;

/**
 * Header of a tile: icon badge and title. With `onPress` it is one Pressable of at least 44 px
 * with a chevron; without it, a plain section heading (no chevron, not focusable as a button).
 */
export const TileHeader: React.FC<{
  testID: string;
  label: string;
  a11yLabel: string;
  icon?: React.ReactNode;
  badge?: string;
  subtitle?: string;
  titleStyle?: 'tile' | 'column';
  onPress?: () => void;
}> = ({ testID, label, a11yLabel, icon, badge, subtitle, titleStyle = 'tile', onPress }) => {
  const content = (
    <>
      {icon ? <View style={[styles.badge, { backgroundColor: badge }]}>{icon}</View> : null}
      <View style={styles.headerText}>
        <Text
          style={titleStyle === 'column' ? styles.columnTitle : styles.title}
          numberOfLines={1}
          maxFontSizeMultiplier={1.2}
        >
          {label}
        </Text>
        {subtitle ? (
          <Text style={styles.headerSub} numberOfLines={1} maxFontSizeMultiplier={1.2}>
            {subtitle}
          </Text>
        ) : null}
      </View>
    </>
  );
  if (!onPress) {
    return (
      <View
        testID={testID}
        accessible
        accessibilityRole="header"
        accessibilityLabel={a11yLabel}
        style={styles.header}
      >
        {content}
      </View>
    );
  }
  return (
    <PressableScale
      size="small"
      testID={testID}
      onPress={onPress}
      hitSlop={HIT}
      accessibilityRole="button"
      accessibilityLabel={a11yLabel}
      style={styles.header}
    >
      {content}
      <Ionicons
        name="chevron-forward"
        size={IconSizes.compact}
        color={Colors.textSecondary}
        accessibilityElementsHidden
        importantForAccessibility="no"
      />
    </PressableScale>
  );
};

// ---------------------------------------------------------------- Steps

const RING = 52;
const RING_STROKE = 6;

/**
 * % of the step goal; the arc stops at 100% while the text shows the real number. Reaching the goal
 * glows once; switching days (`resetKey`) never does.
 */
export const StepsRing: React.FC<{ percent: number; resetKey?: string | number }> = ({
  percent,
  resetKey,
}) => {
  const clamped = Math.min(100, Math.max(0, percent));
  return (
    <View
      style={styles.ring}
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      testID="today-steps-ring"
    >
      <ProgressRing
        size={RING}
        strokeWidth={RING_STROKE}
        progress={clamped / 100}
        color={MOVEMENT.accent}
        trackColor={MOVEMENT.soft}
        resetKey={resetKey}
      >
        <NumberRoll
          value={percent}
          format={formatPercent}
          style={styles.ringText}
          testID="today-steps-percent"
        />
      </ProgressRing>
    </View>
  );
};

const BAR_AREA = 28;
const TIME_LABELS = [6, 12, 18] as const;

/**
 * Hourly bars: relative heights only, scaled to the busiest hour (2 px minimum for an hour with
 * steps, a flat 2 px stub without). Hours at or above half the peak take the accent colour.
 */
export const StepsHourlyBars: React.FC<{ data: HourlySteps }> = ({ data }) => {
  const count = data.heights.length;
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={`Step activity by hour, busiest around ${hourLabel(data.peakHour)}`}
      testID="today-steps-hourly"
      style={styles.hourly}
    >
      <View style={styles.bars} importantForAccessibility="no-hide-descendants">
        {data.heights.map((h, i) => (
          <View
            key={data.startHour + i}
            style={[
              styles.bar,
              {
                height: h > 0 ? Math.max(2, Math.round(h * BAR_AREA)) : 2,
                backgroundColor: data.busy[i] ? MOVEMENT.accent : MOVEMENT.soft,
              },
            ]}
          />
        ))}
      </View>
      <View style={styles.times} importantForAccessibility="no-hide-descendants">
        {TIME_LABELS.filter(h => h >= data.startHour && h < data.startHour + count).map(h => (
          <Text
            key={h}
            style={[styles.timeLabel, { left: `${((h - data.startHour + 0.5) / count) * 100}%` }]}
            maxFontSizeMultiplier={1.1}
          >
            {hourLabel(h)}
          </Text>
        ))}
      </View>
    </View>
  );
};

// ---------------------------------------------------------------- Water

const GLASS_W = 43;
const GLASS_H = 57;
const GLASS_PATH = 'M6 7H43L39 53Q38 58 32 58H17Q11 58 10 53Z';

const levelY = (percent: number) => 58 - Math.min(100, Math.max(0, percent)) * 0.51;

/** The glass; the liquid level follows `percent` (clamped to 0 to 100) and glides to each new level. */
export const WaterGlass: React.FC<{ percent: number }> = ({ percent }) => {
  const reduced = useReducedMotionPref();
  const y = useSharedValue(levelY(percent));

  useEffect(() => {
    const target = levelY(percent);
    y.value = reduced
      ? target
      : withTiming(target, { duration: MotionDurations.fill, easing: MotionCurves.decelerate });
  }, [percent, reduced, y]);

  // The wave surface is rebuilt from the animated level so it stays inside the glass clip path.
  const liquidProps = useAnimatedProps(() => {
    const level = y.value;
    return { d: `M3 ${level}Q12 ${level - 4} 24 ${level}T46 ${level}V60H3Z` };
  });

  return (
    <View
      style={styles.glass}
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      testID="today-water-glass"
    >
      <Svg width={GLASS_W} height={GLASS_H} viewBox="0 0 49 64">
        <Defs>
          <ClipPath id="todayCup">
            <Path d={GLASS_PATH} />
          </ClipPath>
        </Defs>
        <Path d={GLASS_PATH} fill={Colors.card} stroke={WATER.accent} strokeWidth={1.5} />
        <G clipPath="url(#todayCup)">
          <AnimatedPath animatedProps={liquidProps} fill={WATER.accent} opacity={0.85} />
        </G>
        <Path
          d="M31 17h7m-7 9h6m-6 9h5"
          stroke={WATER.accent}
          strokeWidth={1.2}
          strokeLinecap="round"
          opacity={0.6}
        />
      </Svg>
    </View>
  );
};

// ---------------------------------------------------------------- Weight trend

const TREND_W = 145;
const TREND_H = 35;
const PAD_X = 6;
const PAD_Y = 6;

/** Real weigh-ins only: two or more are a line, one is a dot. */
export const WeightTrend: React.FC<{ points: WeightTrendPoint[] }> = ({ points }) => {
  const geo = useMemo(() => {
    if (points.length === 0) return null;
    const kgs = points.map(p => p.kg);
    const lo = Math.min(...kgs);
    const hi = Math.max(...kgs);
    const span = hi - lo;
    const xs = (i: number) =>
      points.length === 1 ? TREND_W / 2 : PAD_X + (i / (points.length - 1)) * (TREND_W - PAD_X * 2);
    const ys = (kg: number) =>
      span === 0 ? TREND_H / 2 : TREND_H - PAD_Y - ((kg - lo) / span) * (TREND_H - PAD_Y * 2);
    const xy = points.map((p, i) => ({ x: xs(i), y: ys(p.kg) }));
    const line = xy
      .map((q, i) => `${i === 0 ? 'M' : 'L'}${q.x.toFixed(1)} ${q.y.toFixed(1)}`)
      .join('');
    const area = `${line}L${xy[xy.length - 1].x.toFixed(1)} ${TREND_H}L${xy[0].x.toFixed(1)} ${TREND_H}Z`;
    return { xy, line, area };
  }, [points]);

  if (!geo) {
    return (
      <Text style={styles.emptyTrend} testID="today-weight-empty">
        No weigh-ins yet
      </Text>
    );
  }

  const first = points[0];
  const last = points[points.length - 1];
  return (
    <View accessible={false} importantForAccessibility="no-hide-descendants">
      <Svg
        width="100%"
        height={34}
        viewBox={`0 0 ${TREND_W} ${TREND_H}`}
        testID="today-weight-trend"
      >
        {points.length > 1 ? (
          <>
            <Path d={geo.area} fill={BODY.tint} />
            <Path
              d={geo.line}
              stroke={BODY.accent}
              strokeWidth={1.7}
              fill="none"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          </>
        ) : null}
        {geo.xy.length <= 2 ? (
          geo.xy.map((q, i) => (
            <Circle
              key={i}
              cx={q.x}
              cy={q.y}
              r={2.6}
              fill={Colors.card}
              stroke={BODY.accent}
              strokeWidth={1.5}
            />
          ))
        ) : (
          <Circle
            cx={geo.xy[geo.xy.length - 1].x}
            cy={geo.xy[geo.xy.length - 1].y}
            r={2.6}
            fill={Colors.card}
            stroke={BODY.accent}
            strokeWidth={1.5}
          />
        )}
      </Svg>
      <View style={styles.dates}>
        {points.length > 1 ? (
          <>
            <Text style={styles.dateText}>{fmtShortDate(first.date)}</Text>
            <Text style={styles.dateText}>{fmtShortDate(last.date)}</Text>
          </>
        ) : (
          <Text style={[styles.dateText, styles.dateSingle]}>{fmtShortDate(last.date)}</Text>
        )}
      </View>
    </View>
  );
};

// ---------------------------------------------------------------- BMI scale

/**
 * The standard BMI colours from `BMI_CATEGORIES` (blue, green, yellow, orange). The bands are
 * decoration next to the written category and the marker, which carry the meaning.
 */
const BMI_SEGMENTS = (['underweight', 'normal', 'overweight', 'obese_1'] as const).map(id => {
  const c = BMI_CATEGORIES.find(cat => cat.id === id)!;
  const from = id === 'underweight' ? BMI_SCALE_MIN : c.minBMI;
  const to = id === 'obese_1' ? BMI_BAR_MAX : c.maxBMI;
  return { id, flex: to - from, color: c.color };
});
const BMI_LABELS = [
  { text: '18.5', at: 18.5 },
  { text: '25', at: 25 },
  { text: '30+', at: 30 },
];
const bmiPct = (v: number): number =>
  ((Math.min(BMI_BAR_MAX, Math.max(BMI_SCALE_MIN, v)) - BMI_SCALE_MIN) /
    (BMI_BAR_MAX - BMI_SCALE_MIN)) *
  100;

export const BmiScale: React.FC<{ bmi: number | null }> = ({ bmi }) => (
  <View accessible={false} importantForAccessibility="no-hide-descendants" testID="today-bmi-scale">
    <View style={styles.bmiTrack}>
      {BMI_SEGMENTS.map(s => (
        <View
          key={s.id}
          style={[
            styles.bmiSegment,
            { flex: s.flex, backgroundColor: bmi === null ? Colors.borderInset : s.color },
          ]}
        />
      ))}
      {bmi !== null ? <View style={[styles.bmiMarker, { left: `${bmiPct(bmi)}%` }]} /> : null}
    </View>
    <View style={styles.bmiLabels}>
      {BMI_LABELS.map(l => (
        <Text key={l.text} style={[styles.bmiLabel, { left: `${bmiPct(l.at)}%` }]}>
          {l.text}
        </Text>
      ))}
    </View>
  </View>
);

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 32,
  },
  headerText: { flex: 1, minWidth: 0 },
  badge: {
    width: 28,
    height: 28,
    borderRadius: 8,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 14,
    lineHeight: 18,
    color: Colors.textPrimary,
  },
  columnTitle: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 13,
    lineHeight: 18,
    color: Colors.textSlate700,
  },
  headerSub: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 12,
    lineHeight: 16,
    color: Colors.textSlate600,
  },
  ring: { width: RING, height: RING, flexShrink: 0 },
  ringText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 12,
    color: MOVEMENT.strong,
  },
  hourly: { marginTop: 10 },
  bars: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 1.5,
    height: BAR_AREA,
    paddingBottom: 2,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: MOVEMENT.soft,
  },
  bar: { flex: 1, borderTopLeftRadius: 2, borderTopRightRadius: 2 },
  times: { height: 14, marginTop: 4 },
  timeLabel: {
    position: 'absolute',
    width: 40,
    marginLeft: -20,
    textAlign: 'center',
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 10,
    color: Colors.textSlate600,
  },
  glass: { width: GLASS_W, height: GLASS_H, flexShrink: 0 },
  emptyTrend: {
    marginTop: 8,
    fontFamily: Fonts.urbanist.regular,
    fontSize: 12,
    lineHeight: 16,
    color: Colors.textSlate600,
  },
  dates: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 2 },
  dateText: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 10,
    color: Colors.textSlate600,
  },
  dateSingle: { flex: 1, textAlign: 'center' },
  bmiTrack: { flexDirection: 'row', height: 6, gap: 2, marginTop: 12 },
  bmiSegment: { height: 6, borderRadius: 3 },
  bmiMarker: {
    position: 'absolute',
    top: -3,
    width: 12,
    height: 12,
    marginLeft: -6,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: Colors.textPrimary,
    backgroundColor: Colors.card,
    elevation: 0,
  },
  bmiLabels: { height: 14, marginTop: 5 },
  bmiLabel: {
    position: 'absolute',
    width: 32,
    marginLeft: -16,
    textAlign: 'center',
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 10,
    color: Colors.textSlate600,
  },
});
