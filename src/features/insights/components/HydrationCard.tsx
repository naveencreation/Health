import React from 'react';
import { View, StyleSheet } from 'react-native';
import Svg, { Circle, ClipPath, Defs, Path, Text as SvgText } from 'react-native-svg';
import { Colors, InsightsPalette as P, InsightsCategoryColors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { BAR_VIEW, glassSurfaceY } from '@/services/insights/overviewChart';
import { fmtLitres } from '@/utils/format';
import { layoutDayLine, DAY_LINE_VIEW } from '@/features/insights/services/noGoalCharts';
import { CardDivider, CardHead, Metric, Muted, OverviewCard } from './OverviewParts';
import { CardFooter } from './CardFooters';

const H = InsightsCategoryColors.hydration;

export interface HydrationCardProps {
  /** Average mL per logged day; null when nothing is logged */
  avgMl: number | null;
  goalMl: number;
  loggedBuckets: number;
  totalBuckets: number;
  bucketNoun: 'days' | 'months';
  /** Replaces the "n of m days logged" footer */
  footer?: string;
  onPress: () => void;
  /** Partial data: the average is over logged days only, and the glass names the goal instead of a percentage */
  partial?: boolean;
  /** No water goal: a line over the daily readings replaces the glass, and the foot links to the goals */
  noGoal?: { values: (number | null)[]; labels: string[]; onSetGoal: () => void };
}

const GLASS = 'M15 8 H57 L53 65 Q53 71 46 71 H26 Q19 71 19 65Z';

export const HydrationCard: React.FC<HydrationCardProps> = ({
  avgMl,
  goalMl,
  loggedBuckets,
  totalBuckets,
  bucketNoun,
  footer,
  onPress,
  partial,
  noGoal,
}) => {
  const fraction = avgMl !== null && goalMl > 0 ? avgMl / goalMl : 0;
  const percent = Math.round(fraction * 100);
  const y = glassSurfaceY(fraction);
  const line = layoutDayLine(noGoal?.values ?? []);
  const goalText = `${fmtLitres(goalMl, 1)} L goal`;
  return (
    <OverviewCard
      tone="tint"
      compact
      onPress={onPress}
      label="Hydration details"
      testID="insights-card-hydration"
      style={styles.flex}
    >
      <CardHead title="Hydration" icon="water-outline" tone="tint" />
      <View style={styles.block}>
        <Metric value={avgMl === null ? '–' : fmtLitres(avgMl, 1)} unit="L" />
        <Muted>{partial ? 'Avg. on logged days' : 'Daily logged average'}</Muted>
      </View>
      {noGoal ? (
        <Svg
          viewBox={`0 0 ${BAR_VIEW.width} ${BAR_VIEW.height}`}
          style={styles.chart}
          accessibilityLabel="Water logged each day"
        >
          <Path d={`M0 ${DAY_LINE_VIEW.baseline}H${BAR_VIEW.width}`} stroke={H.line} fill="none" />
          <Path
            d={line.path}
            stroke={H.accent}
            strokeWidth={2.5}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
          {line.dots.map(d => (
            <Circle key={d.index} cx={d.x} cy={d.y} r={3} fill={H.accent} />
          ))}
          {noGoal?.labels.map((l, i) => (
            <SvgText
              key={i}
              x={line.centers[i]}
              y={DAY_LINE_VIEW.labelY}
              textAnchor="middle"
              fontSize={8}
              fontFamily={Fonts.urbanist.regular}
              fill={P.chartAxis}
            >
              {l}
            </SvgText>
          ))}
        </Svg>
      ) : (
        <Svg
          viewBox={`0 0 ${BAR_VIEW.width} ${BAR_VIEW.height}`}
          style={styles.chart}
          accessibilityLabel={
            partial ? `Daily goal ${fmtLitres(goalMl, 1)} L` : `${percent} percent of ${goalText}`
          }
        >
          <Defs>
            <ClipPath id="insightsGlass">
              <Path d={GLASS} />
            </ClipPath>
          </Defs>
          <Path d={GLASS} fill={P.card} stroke={H.accent} strokeWidth={1.4} />
          <Path
            d={`M12 ${y} Q25 ${y - 6} 37 ${y} T62 ${y} V74 H12Z`}
            fill={Colors.waterSecondary}
            clipPath="url(#insightsGlass)"
          />
          <Path
            d="M43 20h6m-6 11h6m-6 11h6m-6 11h6"
            stroke={H.line}
            strokeWidth={1.3}
            fill="none"
          />
          {partial ? (
            <>
              <SvgText
                x={76}
                y={32}
                fontSize={14}
                fontFamily={Fonts.urbanist.semiBold}
                fill={H.strong}
              >
                {`${fmtLitres(goalMl, 1)} L`}
              </SvgText>
              <SvgText
                x={76}
                y={46}
                fontSize={9}
                fontFamily={Fonts.urbanist.regular}
                fill={P.chartCaption}
              >
                Daily goal
              </SvgText>
            </>
          ) : (
            <>
              <SvgText
                x={77}
                y={32}
                fontSize={19}
                fontFamily={Fonts.urbanist.semiBold}
                fill={H.strong}
              >
                {`${percent}%`}
              </SvgText>
              <SvgText
                x={77}
                y={44}
                fontSize={8}
                fontFamily={Fonts.urbanist.regular}
                fill={P.chartCaption}
              >
                of daily goal
              </SvgText>
              <SvgText
                x={77}
                y={64}
                fontSize={10}
                fontFamily={Fonts.urbanist.regular}
                fill={H.strong}
              >
                {goalText}
              </SvgText>
            </>
          )}
        </Svg>
      )}
      {noGoal ? null : <View style={styles.valueSpacer} />}
      <CardDivider tone="tint" style={noGoal ? styles.dividerGoal : styles.divider} />
      <CardFooter
        logged={footer ?? `${loggedBuckets} of ${totalBuckets} ${bucketNoun} logged`}
        limited={partial}
        noGoal={
          noGoal
            ? {
                text: 'No water goal yet',
                onSetGoal: noGoal.onSetGoal,
                testID: 'insights-set-goal-water',
              }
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
  valueSpacer: { minHeight: 14 },
  divider: { marginTop: 5, marginBottom: 9 },
  dividerGoal: { marginVertical: 9 },
});
