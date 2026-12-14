import React, { useMemo, useState } from 'react';
import { View, Text, StyleSheet, type LayoutChangeEvent } from 'react-native';
import Svg, { Path, Line, Circle } from 'react-native-svg';
import { Fonts } from '@/theme/typography';
import { Colors } from '@/theme/colors';
import { fmtShortDate } from '@/utils/format';
import { daysBetween, smoothPath, type WeightTrendPoint } from '../services/weightTrend';

export interface WeightTrendSparklineProps {
  /** Oldest to newest, at least two */
  points: WeightTrendPoint[];
  goalKg: number;
  /** "Goal 90.0" */
  goalLabel: string;
  /** YYYY-MM-DD, decides whether the right label reads "Today" */
  today: string;
  accessibilityLabel: string;
  height?: number;
  /** Fill behind the chart, used for the dot ring and goal tag; default the screen background */
  surfaceColor?: string;
}

const PAD_X = 8;
const PAD_Y = 10;
const DOMAIN_PAD = 0.12;

/** Quiet trend line with a dashed goal line, a dot on the newest weigh-in and date labels. */
export const WeightTrendSparkline: React.FC<WeightTrendSparklineProps> = ({
  points,
  goalKg,
  goalLabel,
  today,
  accessibilityLabel,
  height = 104,
  surfaceColor = Colors.background,
}) => {
  const [width, setWidth] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setWidth(Math.round(e.nativeEvent.layout.width));

  const geometry = useMemo(() => {
    if (width <= 0 || points.length < 2) return null;
    const kgs = points.map(p => p.kg).concat(goalKg);
    const lo = Math.min(...kgs);
    const hi = Math.max(...kgs);
    const span = hi - lo || 1;
    const min = lo - span * DOMAIN_PAD;
    const max = hi + span * DOMAIN_PAD;
    const innerW = width - PAD_X * 2;
    const innerH = height - PAD_Y * 2;
    const totalDays = Math.max(1, daysBetween(points[0].date, points[points.length - 1].date));
    const yOf = (kg: number) => PAD_Y + (1 - (kg - min) / (max - min)) * innerH;
    const xy = points.map(p => ({
      x: PAD_X + (daysBetween(points[0].date, p.date) / totalDays) * innerW,
      y: yOf(p.kg),
    }));
    const line = smoothPath(xy);
    const last = xy[xy.length - 1];
    const area = `${line} L ${last.x} ${height} L ${xy[0].x} ${height} Z`;
    return { line, area, last, goalY: yOf(goalKg) };
  }, [width, points, goalKg, height]);

  const first = points[0];
  const newest = points[points.length - 1];
  const rightLabel =
    newest && newest.date === today ? 'Today' : newest ? fmtShortDate(newest.date) : '';

  return (
    <View accessible accessibilityRole="image" accessibilityLabel={accessibilityLabel}>
      <View style={{ height }} onLayout={onLayout}>
        {geometry ? (
          <>
            <Svg width={width} height={height}>
              <Path d={geometry.area} fill={Colors.weightLight} />
              <Line
                x1={0}
                y1={geometry.goalY}
                x2={width}
                y2={geometry.goalY}
                stroke={Colors.textMuted}
                strokeWidth={1}
                strokeDasharray="2 4"
                strokeLinecap="round"
              />
              <Path
                d={geometry.line}
                fill="none"
                stroke={Colors.weight}
                strokeWidth={2.5}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <Circle
                cx={geometry.last.x}
                cy={geometry.last.y}
                r={5.5}
                fill={Colors.weight}
                stroke={surfaceColor}
                strokeWidth={2.5}
              />
            </Svg>
            <View
              pointerEvents="none"
              style={[
                styles.goalTag,
                { top: Math.max(0, geometry.goalY - 10), backgroundColor: surfaceColor },
              ]}
            >
              <Text style={styles.goalTagText}>{goalLabel}</Text>
            </View>
          </>
        ) : null}
      </View>
      <View style={styles.axis}>
        <Text style={styles.axisText}>{first ? fmtShortDate(first.date) : ''}</Text>
        <Text style={styles.axisText}>{rightLabel}</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  goalTag: {
    position: 'absolute',
    left: 0,
    height: 20,
    paddingHorizontal: 8,
    justifyContent: 'center',
    borderRadius: 10,
    borderCurve: 'continuous',
    backgroundColor: Colors.background,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.borderWhisper,
    elevation: 0,
  },
  goalTagText: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 11,
    color: Colors.textSecondary,
  },
  axis: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: PAD_X,
    marginTop: 4,
  },
  axisText: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 11,
    color: Colors.textMuted,
  },
});
