import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Circle, Path, Text as SvgText } from 'react-native-svg';
import { InsightsPalette as P, InsightsCategoryColors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { ringArc } from '@/services/insights/overviewChart';
import { goalDelta } from '@/services/insights/goalDelta';
import { fmtInt } from '@/utils/format';
import { CardDivider, CardHead, Metric, Muted, OverviewCard } from './OverviewParts';
import { GroupedBarChart, type BarBucket } from './GroupedBarChart';
import { MONTH_AXIS, YEAR_WIDE_VIEW, YEAR_WIDE_STYLE } from './chartConfig';

const M = InsightsCategoryColors.movement;

export interface YearMovementCardProps {
  avg: number | null;
  goal: number;
  /** Days that met the goal / days with steps logged */
  hits: number;
  logged: number;
  totalSteps: number;
  /** Average steps per logged day of each month; null for a month that has not started */
  values: (number | null)[];
  partialMonth: number | null;
  onPress: () => void;
}

export const YearMovementCard: React.FC<YearMovementCardProps> = ({
  avg,
  goal,
  hits,
  logged,
  totalSteps,
  values,
  partialMonth,
  onPress,
}) => {
  const delta = avg === null ? null : goalDelta(avg, goal, 'daily goal');
  const arc = ringArc(hits, logged);
  const buckets: BarBucket[] = values.map((v, i) => ({
    axis: MONTH_AXIS[i],
    value: v,
    describe: `${MONTH_AXIS[i]}: ${fmtInt(v ?? 0)} steps/day`,
  }));
  return (
    <OverviewCard onPress={onPress} label="Movement details" testID="insights-card-movement">
      <CardHead title="Daily movement" icon="footsteps-outline" category="movement" />
      <View style={styles.main}>
        <View style={styles.grow}>
          <Metric value={avg === null ? '–' : fmtInt(avg)} unit="steps" />
          <Muted>Daily logged average</Muted>
          {delta ? <Text style={styles.positive}>{delta.text}</Text> : null}
        </View>
        <Svg
          viewBox="0 0 116 116"
          style={styles.ring}
          accessibilityLabel={`${hits}/${logged} logged goal days`}
        >
          <Circle cx={58} cy={58} r={46} stroke={M.soft} strokeWidth={9} fill="none" />
          {arc ? (
            <Path d={arc} stroke={M.accent} strokeWidth={9} strokeLinecap="round" fill="none" />
          ) : null}
          <SvgText
            x={58}
            y={55}
            textAnchor="middle"
            fontSize={20}
            fontFamily={Fonts.urbanist.semiBold}
            fill={P.ringText}
          >
            {`${hits}/${logged}`}
          </SvgText>
          <SvgText
            x={58}
            y={70}
            textAnchor="middle"
            fontSize={9}
            fontFamily={Fonts.urbanist.regular}
            fill={P.foot}
          >
            Logged goal days
          </SvgText>
        </Svg>
      </View>
      <View style={styles.chart}>
        <GroupedBarChart
          view={YEAR_WIDE_VIEW}
          barStyle={YEAR_WIDE_STYLE}
          buckets={buckets}
          goal={goal}
          zoneFraction={0}
          category="movement"
          axisColor={P.chartAxis}
          axisSize={8}
          zoneRx={2}
          partialIndex={partialMonth}
          testID="insights-steps-chart"
          accessibilityLabel="Average steps per day by month"
        />
      </View>
      <CardDivider style={styles.divider} />
      <View style={styles.footer}>
        <View>
          <Text style={styles.label}>Total steps</Text>
          <Text style={styles.target}>{fmtInt(totalSteps)}</Text>
        </View>
        <View style={styles.right}>
          <Text style={styles.label}>Daily target</Text>
          <Text style={styles.target}>{`${fmtInt(goal)} steps`}</Text>
        </View>
      </View>
    </OverviewCard>
  );
};

const styles = StyleSheet.create({
  main: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 14 },
  grow: { flex: 1, minWidth: 0 },
  positive: {
    marginTop: 7,
    fontFamily: Fonts.urbanist.regular,
    fontSize: 11,
    color: P.positive,
  },
  ring: { width: 105, height: 105 },
  chart: { marginTop: 11 },
  divider: { marginVertical: 13 },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  right: { alignItems: 'flex-end' },
  label: { fontFamily: Fonts.urbanist.regular, fontSize: 12, lineHeight: 18, color: P.muted },
  target: { fontFamily: Fonts.urbanist.semiBold, fontSize: 13, color: P.target },
});
