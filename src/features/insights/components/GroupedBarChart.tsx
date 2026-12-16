import React, { useState } from 'react';
import { Text, StyleSheet } from 'react-native';
import Svg, { Rect, Path, Text as SvgText } from 'react-native-svg';
import { svgPressProps } from '@/components/common/svgPress';
import { InsightsCategoryColors as K, type InsightsCategory } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { layoutBars, type BarStyle, type BarView } from '@/services/insights/overviewChart';
import { haptics } from '@/utils/haptics';

export interface BarBucket {
  /** Axis text; null leaves this bar unlabelled */
  axis: string | null;
  /** Null when the bucket has not started: no bar and no hit area */
  value: number | null;
  /** What the value line says when the bar is tapped */
  describe: string;
}

export interface GroupedBarChartProps {
  view: BarView;
  barStyle: BarStyle;
  buckets: BarBucket[];
  /** Daily goal in the bars' unit; 0 draws no goal line */
  goal: number;
  /** Half-height of the target zone as a share of the goal; 0 draws the dashed line only */
  zoneFraction: number;
  /** Whose colours the bars, zone and selection take */
  category: InsightsCategory;
  axisColor: string;
  axisSize: number;
  zoneRx: number;
  /** Index of the bucket still in progress: drawn in the lighter colour */
  partialIndex?: number | null;
  /** Fixed render height; the viewBox ratio when omitted */
  height?: number;
  testID: string;
  accessibilityLabel: string;
}

/** Bars per bucket with an optional goal line (and target zone), as the Month and Year charts. */
export const GroupedBarChart: React.FC<GroupedBarChartProps> = ({
  view,
  barStyle,
  buckets,
  goal,
  zoneFraction,
  category,
  axisColor,
  axisSize,
  zoneRx,
  partialIndex = null,
  height,
  testID,
  accessibilityLabel,
}) => {
  const theme = K[category];
  const [selected, setSelected] = useState<number | null>(null);
  const layout = layoutBars(
    buckets.map(b => b.value),
    goal,
    zoneFraction,
    view,
    barStyle
  );
  const sel = selected !== null && buckets[selected]?.value !== null ? selected : null;
  const select = (i: number) => {
    haptics.selection();
    setSelected(prev => (prev === i ? null : i));
  };
  const slot = view.width / Math.max(1, buckets.length);
  return (
    <>
      <Svg
        viewBox={`0 0 ${view.width} ${view.height}`}
        style={
          height
            ? { width: '100%', height }
            : { width: '100%', aspectRatio: view.width / view.height }
        }
        accessibilityLabel={accessibilityLabel}
        testID={testID}
      >
        {layout.zone ? (
          <>
            {zoneFraction > 0 ? (
              <Rect
                x={0}
                y={layout.zone.top}
                width={view.width}
                height={Math.max(2, layout.zone.bottom - layout.zone.top)}
                rx={zoneRx}
                fill={theme.soft}
              />
            ) : null}
            <Path
              d={`M0 ${layout.zone.mid.toFixed(2)}H${view.width}`}
              stroke={theme.strong}
              strokeDasharray="3 3"
              fill="none"
            />
          </>
        ) : null}
        {layout.bars.map(b => {
          if (buckets[b.index].value === null) return null;
          const fill = !b.logged
            ? theme.soft
            : sel === b.index
              ? theme.strong
              : partialIndex === b.index
                ? theme.line
                : theme.accent;
          return (
            <Rect
              key={`bar-${b.index}`}
              x={b.x}
              y={b.y}
              width={b.width}
              height={b.height}
              rx={b.rx}
              fill={fill}
            />
          );
        })}
        {buckets.map((b, i) =>
          b.axis ? (
            <SvgText
              key={`ax-${i}`}
              x={layout.centers[i]}
              y={view.labelY}
              textAnchor="middle"
              fontSize={axisSize}
              fontFamily={Fonts.urbanist.regular}
              fill={axisColor}
            >
              {b.axis}
            </SvgText>
          ) : null
        )}
        {buckets.map((b, i) =>
          b.value === null ? null : (
            <Rect
              key={`hit-${i}`}
              testID={`${testID}-bar-${i}`}
              x={layout.centers[i] - slot / 2}
              y={0}
              width={slot}
              height={view.height}
              fill="transparent"
              {...svgPressProps(() => select(i))}
            />
          )
        )}
      </Svg>
      <Text style={[styles.value, { color: theme.strong }]} testID={`${testID}-value`}>
        {sel !== null ? buckets[sel].describe : ''}
      </Text>
    </>
  );
};

const styles = StyleSheet.create({
  value: {
    minHeight: 14,
    fontFamily: Fonts.urbanist.regular,
    fontSize: 10,
    textAlign: 'center',
  },
});
