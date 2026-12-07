import React, { useState } from 'react';
import {
  GestureResponderEvent,
  LayoutChangeEvent,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Svg, { Circle, Line, Polyline } from 'react-native-svg';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { axisLabelIndices } from '../services/volumeRanges';

export interface TrainingLinePoint {
  key: string;
  /** Short x-axis label, for example "4 Dec". */
  label: string;
  value: number;
}

export interface TrainingLineChartProps {
  points: TrainingLinePoint[];
  selectedIndex: number;
  onSelect: (index: number) => void;
  formatValue: (v: number) => string;
  height?: number;
  accessibilityLabel: string;
  testID?: string;
}

const Y_GUTTER = 40;
const X_LABEL_H = 18;
const PAD = 12;
const MAX_X_LABELS = 5;

/**
 * Line chart with dashed 4,4 gridlines, y ticks (min / mid / max), 11 px date labels and a
 * tap-to-read point: tapping the plot selects the nearest point, which the caller echoes in a
 * readout above the chart.
 */
export const TrainingLineChart: React.FC<TrainingLineChartProps> = ({
  points,
  selectedIndex,
  onSelect,
  formatValue,
  height = 140,
  accessibilityLabel,
  testID,
}) => {
  const [width, setWidth] = useState(300);
  const onLayout = (e: LayoutChangeEvent) => {
    const w = Math.round(e.nativeEvent.layout.width);
    if (w > 0 && w !== width) setWidth(w);
  };

  const plotW = Math.max(40, width - Y_GUTTER - PAD);
  const plotH = height - PAD * 2;
  const vals = points.map(p => p.value);
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  // Pad the range so a flat series still draws mid-chart
  const lo = min === max ? min - 1 : min - (max - min) * 0.1;
  const hi = min === max ? max + 1 : max + (max - min) * 0.1;
  const x = (i: number) =>
    points.length === 1 ? Y_GUTTER + plotW / 2 : Y_GUTTER + (i / (points.length - 1)) * plotW;
  const y = (v: number) => PAD + plotH - ((v - lo) / (hi - lo)) * plotH;
  const xLabelIdx = new Set(axisLabelIndices(points.length, MAX_X_LABELS));

  const handlePress = (e: GestureResponderEvent) => {
    const px = e.nativeEvent.locationX;
    let best = 0;
    let bestDist = Infinity;
    points.forEach((_, i) => {
      const d = Math.abs(x(i) - px);
      if (d < bestDist) {
        bestDist = d;
        best = i;
      }
    });
    onSelect(best);
  };

  const sel = points[selectedIndex];

  return (
    <View
      onLayout={onLayout}
      style={{ height: height + X_LABEL_H }}
      accessible
      accessibilityLabel={accessibilityLabel}
      testID={testID}
    >
      <Svg width={width} height={height} style={styles.abs}>
        {[lo + (hi - lo) * 0.1, (lo + hi) / 2, hi - (hi - lo) * 0.1].map((v, i) => (
          <Line
            key={i}
            x1={Y_GUTTER}
            x2={width - PAD}
            y1={y(v)}
            y2={y(v)}
            stroke={Colors.chartGridDashed}
            strokeWidth={1}
            strokeDasharray="4,4"
          />
        ))}
        <Polyline
          fill="none"
          stroke={Colors.training}
          strokeWidth={2.5}
          strokeLinejoin="round"
          points={points.map((_, i) => `${x(i)},${y(points[i].value)}`).join(' ')}
        />
        {points.map((p, i) => (
          <Circle
            key={p.key}
            cx={x(i)}
            cy={y(p.value)}
            r={i === selectedIndex ? 6 : 3.5}
            fill={i === selectedIndex ? Colors.training : Colors.card}
            stroke={Colors.training}
            strokeWidth={2}
          />
        ))}
      </Svg>

      <Text style={[styles.axis, { top: y(max) - 7 }]}>{formatValue(max)}</Text>
      {max !== min ? (
        <Text style={[styles.axis, { top: y(min) - 7 }]}>{formatValue(min)}</Text>
      ) : null}

      {points.map((p, i) =>
        xLabelIdx.has(i) ? (
          <Text
            key={`x-${p.key}`}
            numberOfLines={1}
            style={[styles.xLabel, { left: x(i) - 32, top: height + 2 }]}
          >
            {p.label}
          </Text>
        ) : null
      )}

      <Pressable
        onPress={handlePress}
        style={[styles.abs, { width, height }]}
        accessibilityRole="adjustable"
        accessibilityLabel={sel ? `${sel.label}, ${formatValue(sel.value)}` : accessibilityLabel}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={e => {
          if (e.nativeEvent.actionName === 'increment')
            onSelect(Math.min(points.length - 1, selectedIndex + 1));
          if (e.nativeEvent.actionName === 'decrement') onSelect(Math.max(0, selectedIndex - 1));
        }}
        testID={testID ? `${testID}-touch` : undefined}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  abs: { position: 'absolute', left: 0, top: 0 },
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
  xLabel: {
    position: 'absolute',
    width: 64,
    textAlign: 'center',
    fontFamily: Fonts.urbanist.medium,
    fontSize: 11,
    color: Colors.textMuted,
  },
});
