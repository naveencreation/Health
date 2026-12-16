import React, { useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Rect, Path, Text as SvgText } from 'react-native-svg';
import { svgPressProps } from '@/components/common/svgPress';
import { InsightsPalette as P, InsightsCategoryColors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { layoutBars, BAR_VIEW } from '@/services/insights/overviewChart';
import { CALORIE_ZONE_FRACTION } from '@/services/insights/seriesSummary';
import type { PeriodDay } from '@/services/insights/periodRange';
import { fmtInt } from '@/utils/format';
import { haptics } from '@/utils/haptics';
import { CardDivider, CardHead, Metric, Muted, OverviewCard } from './OverviewParts';
import { CardFooter } from './CardFooters';

const N = InsightsCategoryColors.nutrition;

export interface NutritionCardProps {
  /** Average kcal per logged day; null when nothing is logged */
  avg: number | null;
  goal: number;
  values: (number | null)[];
  days: PeriodDay[];
  /** Plural noun of one bucket: 'days' or 'months' */
  bucketNoun: 'days' | 'months';
  onPress: () => void;
  /** Partial data: the average is over logged days only and the foot says the data is limited */
  partial?: boolean;
  /** No calorie goal: plain bars without the target zone, and a Set goal link in the foot */
  onSetGoal?: () => void;
}

/** Month view labels only a few days so the thin bars stay readable. */
const showAxisLabel = (timeframeDays: number, i: number, label: string): boolean =>
  timeframeDays <= 12 || (i % 7 === 0 && label !== '');

export const NutritionCard: React.FC<NutritionCardProps> = ({
  avg,
  goal,
  values,
  days,
  bucketNoun,
  onPress,
  partial,
  onSetGoal,
}) => {
  const [selected, setSelected] = useState<number | null>(null);
  const layout = layoutBars(values, onSetGoal ? 0 : goal, CALORIE_ZONE_FRACTION);
  const logged = values.filter(v => (v ?? 0) > 0).length;
  const chartLabel = days
    .map((d, i) =>
      (values[i] ?? 0) > 0 ? `${d.tooltipLabel} ${fmtInt(values[i] as number)} kcal` : null
    )
    .filter(Boolean)
    .join(', ');
  const sel = selected !== null && (values[selected] ?? 0) > 0 ? selected : null;

  const select = (i: number) => {
    haptics.selection();
    setSelected(prev => (prev === i ? null : i));
  };

  return (
    <OverviewCard
      compact
      onPress={onPress}
      label="Nutrition details"
      testID="insights-card-nutrition"
      style={styles.flex}
    >
      <CardHead title="Nutrition" icon="restaurant-outline" category="nutrition" />
      <View style={styles.block}>
        <Metric value={avg === null ? '–' : fmtInt(avg)} unit="kcal" />
        <Muted>{partial ? 'Avg. on logged days' : 'Daily logged average'}</Muted>
      </View>
      <Svg
        viewBox={`0 0 ${BAR_VIEW.width} ${BAR_VIEW.height}`}
        style={styles.chart}
        accessibilityLabel={chartLabel ? `Logged calories: ${chartLabel}` : 'No calories logged'}
      >
        {layout.zone ? (
          <>
            <Rect
              x={0}
              y={layout.zone.top}
              width={BAR_VIEW.width}
              height={Math.max(2, layout.zone.bottom - layout.zone.top)}
              rx={3}
              fill={N.soft}
            />
            <Path
              d={`M0 ${layout.zone.mid}H${BAR_VIEW.width}`}
              stroke={N.strong}
              strokeDasharray="3 3"
              fill="none"
            />
            <SvgText
              x={138}
              y={layout.zone.bottom + 9}
              textAnchor="end"
              fontSize={8}
              fontFamily={Fonts.urbanist.regular}
              fill={P.chartCaption}
            >
              Target zone
            </SvgText>
          </>
        ) : null}
        {onSetGoal ? <Path d="M0 61H140" stroke={P.baselineNoGoal} fill="none" /> : null}
        {layout.bars.map(b => (
          <Rect
            key={`bar-${b.index}`}
            x={b.x}
            y={b.y}
            width={b.width}
            height={b.height}
            rx={b.rx}
            fill={!b.logged ? N.soft : sel === b.index ? N.strong : onSetGoal ? N.line : N.accent}
          />
        ))}
        {days.map((d, i) =>
          showAxisLabel(days.length, i, d.axisLabel) ? (
            <SvgText
              key={`ax-${i}`}
              x={layout.centers[i]}
              y={BAR_VIEW.labelY}
              textAnchor="middle"
              fontSize={8}
              fontFamily={Fonts.urbanist.regular}
              fill={P.chartAxis}
            >
              {d.axisLabel}
            </SvgText>
          ) : null
        )}
        {layout.bars.map(b =>
          b.logged ? (
            <Rect
              key={`hit-${b.index}`}
              testID={`insights-bar-${b.index}`}
              x={layout.centers[b.index] - BAR_VIEW.width / (2 * values.length)}
              y={0}
              width={BAR_VIEW.width / values.length}
              height={BAR_VIEW.height}
              fill="transparent"
              {...svgPressProps(() => select(b.index))}
            />
          ) : null
        )}
      </Svg>
      {onSetGoal && sel === null ? null : (
        <Text style={styles.chartValue} testID="insights-bar-value">
          {sel !== null ? `${days[sel].tooltipLabel} · ${fmtInt(values[sel] as number)} kcal` : ''}
        </Text>
      )}
      <CardDivider style={onSetGoal ? styles.dividerGoal : styles.divider} />
      <CardFooter
        logged={`${logged} of ${days.length} ${bucketNoun} logged`}
        limited={partial}
        noGoal={
          onSetGoal
            ? { text: 'No calorie goal yet', onSetGoal, testID: 'insights-set-goal-calories' }
            : undefined
        }
      />
    </OverviewCard>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  block: { marginTop: 13 },
  chart: { width: '100%', height: 86, marginTop: 10 },
  chartValue: {
    minHeight: 14,
    fontFamily: Fonts.urbanist.regular,
    fontSize: 10,
    textAlign: 'center',
    color: N.strong,
  },
  divider: { marginTop: 5, marginBottom: 9 },
  dividerGoal: { marginVertical: 9 },
});
