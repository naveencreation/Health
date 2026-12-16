import React from 'react';
import { StyleSheet } from 'react-native';
import Svg, { Path, Rect, Text as SvgText } from 'react-native-svg';
import { svgPressProps } from '@/components/common/svgPress';
import { InsightsPalette as P } from '@/theme/colors';
import { useDetailTheme } from './DetailTheme';
import { Fonts } from '@/theme/typography';
import {
  barSlots,
  valueY,
  type Axis,
  type DetailChartView,
} from '@/features/insights/services/detailShared';

export interface DetailBarSegment {
  value: number;
  color: string;
}

export interface DetailBarData {
  /** Stacked from the bottom; empty for a bucket with nothing recorded */
  segments: DetailBarSegment[];
  /** Whether the bucket has started: future buckets draw no stub and cannot be tapped */
  started: boolean;
  /** Axis text under the bar; null leaves it blank */
  axis: string | null;
  /** Spoken description of the bar */
  label: string;
}

export interface DetailBarChartProps {
  view: DetailChartView;
  axis: Axis;
  /** Goal value in the axis unit; 0 draws no goal line */
  goal: number;
  /** Text above the goal line, right aligned ('Goal · 3.3 L'); the step chart prints none */
  goalLabel?: string;
  /** Pale goal zone behind the plot, in the axis unit (nutrition: ±10% around the goal) */
  goalBand?: { low: number; high: number } | null;
  bars: DetailBarData[];
  selected: number | null;
  onSelect: (index: number) => void;
  testID: string;
  accessibilityLabel: string;
}

const MIN_BAR = 3;

/** The plot of a detail page: a labelled y-axis, a dashed goal line, stacked bars and day labels. */
export const DetailBarChart: React.FC<DetailBarChartProps> = ({
  view,
  axis,
  goal,
  goalLabel,
  goalBand,
  bars,
  selected,
  onSelect,
  testID,
  accessibilityLabel,
}) => {
  const theme = useDetailTheme();
  const slots = barSlots(bars.length, view);
  const goalY = goal > 0 ? valueY(goal, axis.top, view) : null;
  const bandTop = goalBand ? valueY(goalBand.high, axis.top, view) : null;
  const bandBottom = goalBand ? valueY(goalBand.low, axis.top, view) : null;
  const goalOnTick = axis.ticks.some(t => t.value === goal);
  const slotWidth = slots.length > 1 ? slots[1].x - slots[0].x : view.weekBar.step;
  const font = Fonts.urbanist.regular;
  return (
    <Svg
      viewBox={`0 0 ${view.width} ${view.height}`}
      style={[styles.chart, { aspectRatio: view.width / view.height }]}
      accessibilityLabel={accessibilityLabel}
      testID={testID}
    >
      {bandTop !== null && bandBottom !== null ? (
        <Rect
          x={view.plotLeft}
          y={bandTop}
          width={view.plotRight - view.plotLeft}
          height={Math.max(0, bandBottom - bandTop)}
          rx={3}
          fill={theme.soft}
        />
      ) : null}
      {axis.ticks.map(t => {
        const y = valueY(t.value, axis.top, view);
        const isGoal = goalOnTick && t.value === goal;
        return (
          <React.Fragment key={t.value}>
            <Path
              d={`M${view.plotLeft} ${y.toFixed(2)}H${view.plotRight}`}
              stroke={isGoal ? theme.strong : P.gridLine}
              strokeDasharray={isGoal ? '4 3' : undefined}
              fill="none"
            />
            <SvgText
              x={view.axisX}
              y={y + view.axisDy}
              textAnchor="end"
              fontSize={9}
              fontFamily={font}
              fill={P.chartCaption}
            >
              {t.label}
            </SvgText>
          </React.Fragment>
        );
      })}
      {goalY !== null && !goalOnTick ? (
        <Path
          d={`M${view.plotLeft} ${goalY.toFixed(2)}H${view.plotRight}`}
          stroke={theme.strong}
          strokeDasharray="4 3"
          fill="none"
        />
      ) : null}
      {goalY !== null && goalLabel ? (
        <SvgText
          x={view.plotRight - 4}
          y={(bandTop ?? goalY) - (bandTop !== null ? 4 : 5)}
          textAnchor="end"
          fontSize={9}
          fontFamily={font}
          fill={theme.strong}
        >
          {goalLabel}
        </SvgText>
      ) : null}

      {bars.map((bar, i) => {
        const slot = slots[i];
        const total = bar.segments.reduce((t, s) => t + s.value, 0);
        const rx = Math.min(view.rx, slot.width / 2);
        if (total <= 0) {
          return bar.started ? (
            <Rect
              key={`bar-${i}`}
              x={slot.x}
              y={view.baseline - 4}
              width={slot.width}
              height={4}
              rx={2}
              fill="none"
              stroke={theme.accent}
              strokeDasharray="3 2"
            />
          ) : null;
        }
        const top = Math.min(valueY(total, axis.top, view), view.baseline - MIN_BAR);
        const height = view.baseline - top;
        const rects: React.ReactNode[] = [];
        // Back to front: the whole bar in the top colour, then each lower part over it
        let used = 0;
        const parts = bar.segments.filter(s => s.value > 0);
        const bottoms = parts.map(s => {
          used += s.value;
          return used;
        });
        for (let p = parts.length - 1; p >= 0; p--) {
          const partTop = Math.min(valueY(bottoms[p], axis.top, view), view.baseline - MIN_BAR);
          const partHeight = view.baseline - partTop;
          rects.push(
            <Rect
              key={`seg-${i}-${p}`}
              x={slot.x}
              y={partTop}
              width={slot.width}
              height={partHeight}
              rx={rx}
              fill={parts[p].color}
            />
          );
          if (p < parts.length - 1) {
            // Square the top of a lower part so the part above meets it flat
            rects.push(
              <Rect
                key={`flat-${i}-${p}`}
                x={slot.x}
                y={partTop}
                width={slot.width}
                height={Math.min(rx, partHeight)}
                fill={parts[p].color}
              />
            );
          }
        }
        return (
          <React.Fragment key={`bar-${i}`}>
            {rects}
            {selected === i ? (
              <Rect
                x={slot.x}
                y={top}
                width={slot.width}
                height={height}
                rx={rx}
                fill="none"
                stroke={P.textHeroHeadline}
                strokeWidth={2}
              />
            ) : null}
          </React.Fragment>
        );
      })}

      {bars.map((bar, i) =>
        bar.axis ? (
          <SvgText
            key={`ax-${i}`}
            x={slots[i].cx}
            y={view.labelY}
            textAnchor="middle"
            fontSize={10}
            fontFamily={font}
            fill={P.chartCaption}
          >
            {bar.axis}
          </SvgText>
        ) : null
      )}

      {bars.map((bar, i) =>
        bar.started ? (
          <Rect
            key={`hit-${i}`}
            testID={`${testID}-bar-${i}`}
            x={slots[i].cx - slotWidth / 2}
            y={view.plotTop - 6}
            width={slotWidth}
            height={view.baseline - view.plotTop + 6}
            fill="transparent"
            {...svgPressProps(() => onSelect(i), { label: bar.label })}
          />
        ) : null
      )}
    </Svg>
  );
};

const styles = StyleSheet.create({
  chart: { width: '100%', marginTop: 16, marginBottom: 2 },
});
