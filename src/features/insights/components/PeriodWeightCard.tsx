import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Circle, Path, Text as SvgText } from 'react-native-svg';
import { InsightsPalette as P, InsightsCategoryColors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { layoutWeightLine, type LineInput } from '@/features/weight/services/weightLine';
import { CardDivider, CardHead, Metric, OverviewCard } from './OverviewParts';
import { MONTH_AXIS, NARROW_AXIS_MONTHS } from './chartConfig';
const B = InsightsCategoryColors.body;

export interface WeightStat {
  value: string;
  label: string;
}

export interface PeriodWeightCardProps {
  timeframe: 'monthly' | 'yearly';
  /** Null when no weigh-in was ever logged */
  current: { text: string; unit: string; lastLabel: string | null } | null;
  /** "−1.6 kg"; null hides the right column */
  change: string | null;
  /** "This month" */
  changeCaption: string;
  /** Weigh-ins in the viewed period (display unit), left to right. Fewer than two shows the empty line. */
  points: LineInput[];
  /** Goal in the display unit; null without one */
  goal: number | null;
  formatValue: (v: number) => string;
  /** Month: first and last weigh-in dates, e.g. '2 Nov' and '28 Nov' */
  dateLabels: [string, string] | null;
  /** "90 kg goal" */
  goalLabel: string;
  emptyText: string;
  stats: WeightStat[];
  onPress: () => void;
}

const MONTH_GEO = { x0: 12, x1: 298, yTop: 20, yBottom: 90 };
const YEAR_GEO = { x0: 12, x1: 328, yTop: 19.4, yBottom: 93.6 };

export const PeriodWeightCard: React.FC<PeriodWeightCardProps> = ({
  timeframe,
  current,
  change,
  changeCaption,
  points,
  goal,
  formatValue,
  dateLabels,
  goalLabel,
  emptyText,
  stats,
  onPress,
}) => {
  const year = timeframe === 'yearly';
  const mutedColor = year ? P.weightAxis : P.muted;
  const showChart = points.length >= 2;
  const geo = year ? YEAR_GEO : MONTH_GEO;
  const layout = showChart ? layoutWeightLine(points, goal, geo, year ? 105 : 90) : null;
  const first = layout?.points[0];
  const last = layout?.points[layout.points.length - 1];
  const pts = layout?.points ?? [];
  // SVG y grows downward: a smaller y is higher on the chart
  const firstBelow = pts.length > 1 && pts[1].y < pts[0].y;
  const lastBelow = pts.length > 1 && pts[pts.length - 2].y < pts[pts.length - 1].y;

  return (
    <OverviewCard tone="body" onPress={onPress} label="Body details" testID="insights-card-body">
      <CardHead
        title="Body weight"
        icon="scale-outline"
        tone="body"
        bare={!year}
        arrowSize={year ? 13 : 15}
      />
      {current ? (
        <View style={styles.main}>
          <View>
            <Metric value={current.text} unit={current.unit} />
            <Text style={[styles.muted, { color: mutedColor }]}>
              {current.lastLabel ? `Last recorded · ${current.lastLabel}` : 'Last recorded'}
            </Text>
          </View>
          {change ? (
            <View style={styles.right}>
              <Text style={styles.delta}>{change}</Text>
              <Text style={[styles.muted, { color: mutedColor }]}>{changeCaption}</Text>
            </View>
          ) : null}
        </View>
      ) : (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>No weigh-ins yet</Text>
          <Text style={[styles.muted, { color: mutedColor }]}>
            Log your weight to see how far you have come.
          </Text>
        </View>
      )}
      {current && layout && first && last ? (
        <Svg
          viewBox={year ? '0 0 340 130' : '0 0 310 115'}
          style={[styles.journey, { aspectRatio: year ? 340 / 130 : 310 / 115 }]}
          accessibilityLabel={`${year ? 'Yearly' : 'Monthly'} weight trend from ${formatValue(points[0].value)} to ${formatValue(points[points.length - 1].value)}`}
          testID="insights-weight-chart"
        >
          {year ? (
            <>
              <Path d={`M12 ${YEAR_GEO.yTop}H328`} stroke={B.line} strokeWidth={1} />
              <Path
                d={`M12 ${((YEAR_GEO.yTop + YEAR_GEO.yBottom) / 2).toFixed(1)}H328`}
                stroke={B.line}
                strokeWidth={1}
              />
            </>
          ) : null}
          {layout.goalY !== null ? (
            <Path
              d={`M${year ? 12 : 10} ${layout.goalY}H${year ? 328 : 300}`}
              stroke={year ? B.line : B.strong}
              strokeWidth={1}
              strokeDasharray="4 4"
            />
          ) : null}
          <Path d={layout.areaPath} fill={B.soft} />
          <Path
            d={layout.linePath}
            fill="none"
            stroke={B.accent}
            strokeWidth={2.5}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          {layout.points.map((p, i) => (
            <Circle
              key={i}
              cx={p.x}
              cy={p.y}
              r={year ? 3.7 : 4}
              fill={B.accent}
              stroke={year ? B.tint : undefined}
            />
          ))}
          <SvgText
            x={first.x}
            // below the dot when the line climbs through the space above it
            y={firstBelow ? first.y + 14 : first.y - (year ? 10.4 : 8)}
            fontSize={year ? 10 : 9}
            fontFamily={Fonts.urbanist.regular}
            fill={year ? B.strong : P.weightLabel}
          >
            {first.value.toFixed(1)}
          </SvgText>
          <SvgText
            x={last.x}
            y={lastBelow ? last.y + 14 : last.y - (year ? 8 : 9)}
            fontSize={year ? 10 : 9}
            textAnchor="end"
            fontFamily={year ? Fonts.urbanist.semiBold : Fonts.urbanist.regular}
            fill={year ? B.strong : P.weightLabel}
          >
            {last.value.toFixed(1)}
          </SvgText>
          {layout.goalY !== null ? (
            <SvgText
              x={year ? 328 : 298}
              y={layout.goalY - (year ? 3 : 6)}
              fontSize={9}
              textAnchor="end"
              fontFamily={Fonts.urbanist.regular}
              fill={year ? P.weightAxis : P.weightLabel}
            >
              {goalLabel}
            </SvgText>
          ) : null}
          {year
            ? NARROW_AXIS_MONTHS.map(m => (
                <SvgText
                  key={m}
                  x={12 + (m * 316) / 11}
                  y={123}
                  fontSize={9}
                  textAnchor="middle"
                  fontFamily={Fonts.urbanist.regular}
                  fill={P.weightAxis}
                >
                  {MONTH_AXIS[m]}
                </SvgText>
              ))
            : dateLabels
              ? [
                  <SvgText
                    key="s"
                    x={12}
                    y={108}
                    fontSize={9}
                    fontFamily={Fonts.urbanist.regular}
                    fill={P.weightLabel}
                  >
                    {dateLabels[0]}
                  </SvgText>,
                  <SvgText
                    key="e"
                    x={298}
                    y={108}
                    fontSize={9}
                    textAnchor="end"
                    fontFamily={Fonts.urbanist.regular}
                    fill={P.weightLabel}
                  >
                    {dateLabels[1]}
                  </SvgText>,
                ]
              : null}
        </Svg>
      ) : current ? (
        <Text
          style={[styles.muted, styles.emptyLine, { color: mutedColor }]}
          testID="insights-weight-empty"
        >
          {emptyText}
        </Text>
      ) : null}
      <CardDivider tone="body" style={styles.divider} />
      <View style={styles.stats}>
        {stats.map(s => (
          <View key={s.label} style={styles.stat}>
            <Text style={styles.statValue}>{s.value}</Text>
            <Text style={[styles.statLabel, { color: mutedColor }]}>{s.label}</Text>
          </View>
        ))}
      </View>
    </OverviewCard>
  );
};

const styles = StyleSheet.create({
  main: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
  },
  right: { alignItems: 'flex-end' },
  delta: { fontFamily: Fonts.urbanist.bold, fontSize: 24, letterSpacing: -0.6, color: P.delta },
  muted: { fontFamily: Fonts.urbanist.regular, fontSize: 12, lineHeight: 18 },
  journey: { width: '100%', marginTop: 14 },
  emptyLine: { marginTop: 14 },
  empty: { marginTop: 14, gap: 4 },
  emptyTitle: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 22,
    letterSpacing: -0.6,
    color: P.textStrong,
  },
  divider: { marginTop: 3, marginBottom: 13 },
  stats: { flexDirection: 'row', gap: 6 },
  stat: { flex: 1, alignItems: 'center', gap: 4 },
  statValue: { fontFamily: Fonts.urbanist.bold, fontSize: 16, color: P.calStat },
  statLabel: { fontFamily: Fonts.urbanist.regular, fontSize: 10, lineHeight: 15 },
});
