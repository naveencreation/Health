import React, { useState } from 'react';
import { View, Text, StyleSheet, LayoutChangeEvent } from 'react-native';
import Svg, { Rect, Line } from 'react-native-svg';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { CALORIE_ZONE_FRACTION } from '@/services/insights/seriesSummary';
import type { PeriodDay } from '@/services/insights/periodRange';
import { fmtInt } from '@/utils/format';

const CHART_HEIGHT = 150;
const TOP_PAD = 16;
const PLOT_HEIGHT = CHART_HEIGHT - TOP_PAD;
const MAX_BAR_WIDTH = 28;
const STUB_HEIGHT = 8;
const MIN_TODAY_HEIGHT = 14;
const BAR_RADIUS = 6;
/** Bars that fall short of the goal in 'line' mode */
const MISSED_OPACITY = 0.55;

export interface WeekBarChartProps {
  values: (number | null)[];
  days: PeriodDay[];
  goal: number;
  /** Buckets that have started (up to and including today) */
  elapsed: number;
  todayStr: string;
  /**
   * 'zone': a soft band around the goal (calories).
   * 'line': a single dashed goal line; bars that reach it are solid, the rest fainter.
   */
  goalMode: 'zone' | 'line';
  /** Bar colour (and today's outline) */
  color: string;
  /** Dashed goal line colour; defaults to the success green used by the zone band */
  goalColor?: string;
  formatValue?: (v: number) => string;
  accessibilityLabel: string;
}

/** One bar per day with the goal drawn as a zone band or a dashed line. */
export const WeekBarChart: React.FC<WeekBarChartProps> = ({
  values,
  days,
  goal,
  elapsed,
  todayStr,
  goalMode,
  color,
  goalColor = Colors.successDark,
  formatValue = fmtInt,
  accessibilityLabel,
}) => {
  const [width, setWidth] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);

  const n = Math.max(1, days.length);
  const colW = width / n;
  const barW = Math.min(MAX_BAR_WIDTH, colW * 0.6);
  const low = goal * (1 - CALORIE_ZONE_FRACTION);
  const high = goal * (1 + CALORIE_ZONE_FRACTION);
  const goalTop = goalMode === 'zone' ? high : goal;
  const maxVal = Math.max(goalTop, ...values.map(v => v ?? 0), 1) * 1.08;
  const yOf = (v: number) => TOP_PAD + PLOT_HEIGHT * (1 - v / maxVal);
  const baseY = CHART_HEIGHT;

  return (
    <View accessible accessibilityRole="image" accessibilityLabel={accessibilityLabel}>
      <View style={styles.plot} onLayout={onLayout}>
        {width > 0 ? (
          <>
            <Svg width={width} height={CHART_HEIGHT}>
              {goal > 0 ? (
                <>
                  {goalMode === 'zone' ? (
                    <Rect
                      x={0}
                      y={yOf(high)}
                      width={width}
                      height={yOf(low) - yOf(high)}
                      fill={Colors.successLight}
                    />
                  ) : null}
                  <Line
                    x1={0}
                    x2={width}
                    y1={yOf(goal)}
                    y2={yOf(goal)}
                    stroke={goalColor}
                    strokeWidth={1}
                    strokeDasharray="4 4"
                  />
                </>
              ) : null}
              {days.map((d, i) => {
                if (i >= elapsed) return null;
                const v = values[i] ?? 0;
                const x = i * colW + (colW - barW) / 2;
                const isToday = d.dateStr === todayStr;
                if (v <= 0) {
                  return (
                    <Rect
                      key={d.dateStr}
                      x={x}
                      y={baseY - STUB_HEIGHT}
                      width={barW}
                      height={STUB_HEIGHT}
                      rx={4}
                      fill={Colors.borderWhisper}
                    />
                  );
                }
                const h = Math.max(isToday ? MIN_TODAY_HEIGHT : 2, baseY - yOf(v));
                if (isToday) {
                  return (
                    <Rect
                      key={d.dateStr}
                      x={x + 1}
                      y={baseY - h + 1}
                      width={barW - 2}
                      height={h - 2}
                      rx={BAR_RADIUS}
                      fill="none"
                      stroke={color}
                      strokeWidth={1.5}
                      strokeDasharray="4 3"
                    />
                  );
                }
                const reached = goalMode === 'zone' || goal <= 0 || v >= goal;
                return (
                  <Rect
                    key={d.dateStr}
                    x={x}
                    y={baseY - h}
                    width={barW}
                    height={h}
                    rx={BAR_RADIUS}
                    fill={color}
                    opacity={reached ? 1 : MISSED_OPACITY}
                  />
                );
              })}
            </Svg>
            {days.map((d, i) => {
              const v = values[i] ?? 0;
              if (i >= elapsed || v <= 0) return null;
              const top = Math.max(0, yOf(v) - 16);
              return (
                <Text
                  key={d.dateStr}
                  style={[styles.valueLabel, { left: i * colW, width: colW, top }]}
                  numberOfLines={1}
                >
                  {formatValue(v)}
                </Text>
              );
            })}
          </>
        ) : null}
      </View>
      <View style={styles.axis}>
        {days.map((d, i) => {
          const isToday = d.dateStr === todayStr;
          const future = i >= elapsed;
          return (
            <Text
              key={d.dateStr}
              style={[styles.axisLabel, isToday && styles.axisToday, future && styles.axisFuture]}
              numberOfLines={1}
            >
              {isToday ? 'Today' : d.axisLabel}
            </Text>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  plot: { height: CHART_HEIGHT },
  valueLabel: {
    position: 'absolute',
    textAlign: 'center',
    fontFamily: Fonts.urbanist.medium,
    fontSize: 11,
    color: Colors.textSecondary,
  },
  axis: { flexDirection: 'row', marginTop: 6 },
  axisLabel: {
    flex: 1,
    textAlign: 'center',
    fontFamily: Fonts.urbanist.medium,
    fontSize: 11,
    color: Colors.textSecondary,
  },
  axisToday: { fontFamily: Fonts.urbanist.semiBold, color: Colors.textPrimary },
  axisFuture: { color: Colors.textMuted },
});
