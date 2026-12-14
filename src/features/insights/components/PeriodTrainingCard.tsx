import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import Svg, { Rect, Text as SvgText } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { InsightsPalette as P, InsightsCategoryColors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { layoutWeekBars, WEEK_BARS } from '@/services/insights/overviewChart';
import { CardDivider, CardHead, Metric, Muted, OverviewCard } from './OverviewParts';
import { GroupedBarChart, type BarBucket } from './GroupedBarChart';
import { MONTH_AXIS, YEAR_WIDE_STYLE, YEAR_WIDE_VIEW } from './chartConfig';

interface Base {
  count: number;
  /** "Workouts this month" */
  label: string;
  onPress: () => void;
}

const T = InsightsCategoryColors.training;

export interface MonthTrainingCardProps extends Base {
  /** Sessions in each calendar week of the month */
  weeks: number[];
  weeksWithTraining: number;
  personalRecords: number;
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Month: sessions per calendar week as tracks with a fill, and one line of context. */
export const MonthTrainingCard: React.FC<MonthTrainingCardProps> = ({
  count,
  label,
  weeks,
  weeksWithTraining,
  personalRecords,
  onPress,
}) => {
  const bars = layoutWeekBars(weeks);
  const { track } = WEEK_BARS;
  const note =
    `${plural(weeksWithTraining, 'week', 'weeks')} with training` +
    (personalRecords > 0
      ? ` · ${plural(personalRecords, 'personal record', 'personal records')}`
      : '');
  return (
    <OverviewCard
      onPress={onPress}
      label="Training details"
      testID="insights-card-training"
      style={styles.gap}
    >
      <CardHead
        title="Training"
        icon="barbell-outline"
        category="training"
        iconSize={19}
        arrowSize={15}
      />
      <View style={styles.main}>
        <View style={styles.grow}>
          <Metric value={String(count)} unit={count === 1 ? 'session' : 'sessions'} />
          <Muted>{label}</Muted>
        </View>
        <Svg
          viewBox="0 0 145 90"
          style={styles.weekChart}
          accessibilityLabel={`Workout counts by week: ${weeks.join(', ')}`}
          testID="insights-training-weeks"
        >
          {bars.map((b, i) => (
            <React.Fragment key={i}>
              <Rect
                x={b.x}
                y={track.top}
                width={track.width}
                height={track.height}
                rx={5}
                fill={T.soft}
              />
              {b.fillHeight > 0 ? (
                <Rect
                  x={b.x}
                  y={b.fillY}
                  width={track.width}
                  height={b.fillHeight}
                  rx={5}
                  fill={T.accent}
                />
              ) : null}
              <SvgText
                x={b.labelX}
                y={WEEK_BARS.labelY}
                fontSize={8}
                textAnchor="middle"
                fontFamily={Fonts.urbanist.regular}
                fill={P.trainAxis}
              >
                {`W${i + 1}`}
              </SvgText>
            </React.Fragment>
          ))}
        </Svg>
      </View>
      <Text style={styles.note}>{note}</Text>
    </OverviewCard>
  );
};

export interface YearTrainingCardProps extends Base {
  /** Sessions per month; null for a month that has not started */
  values: (number | null)[];
  monthsTrained: number;
  elapsedMonths: number;
  personalRecords: number;
  partialMonth: number | null;
}

/** Year: sessions per month as bars, months trained, and the personal-records row. */
export const YearTrainingCard: React.FC<YearTrainingCardProps> = ({
  count,
  label,
  values,
  monthsTrained,
  elapsedMonths,
  personalRecords,
  partialMonth,
  onPress,
}) => {
  const buckets: BarBucket[] = values.map((v, i) => ({
    axis: MONTH_AXIS[i],
    value: v,
    describe: `${MONTH_AXIS[i]}: ${plural(v ?? 0, 'workout', 'workouts')}`,
  }));
  return (
    <OverviewCard
      onPress={onPress}
      label="Training details"
      testID="insights-card-training"
      style={styles.gap}
    >
      <CardHead title="Training" icon="barbell-outline" category="training" />
      <View style={styles.yearMain}>
        <View>
          <Metric value={String(count)} unit={count === 1 ? 'session' : 'sessions'} />
          <Muted>{label}</Muted>
        </View>
        <View style={styles.right}>
          <Text style={styles.delta}>{`${monthsTrained}/${elapsedMonths}`}</Text>
          <Muted>Months trained</Muted>
        </View>
      </View>
      <View style={styles.yearChart}>
        <GroupedBarChart
          view={YEAR_WIDE_VIEW}
          barStyle={YEAR_WIDE_STYLE}
          buckets={buckets}
          goal={0}
          zoneFraction={0}
          category="training"
          axisColor={P.chartAxis}
          axisSize={8}
          zoneRx={2}
          partialIndex={partialMonth}
          testID="insights-training-chart"
          accessibilityLabel="Workouts by month"
        />
      </View>
      {personalRecords > 0 ? (
        <>
          <CardDivider style={styles.divider} />
          <Pressable
            onPress={onPress}
            accessibilityRole="button"
            accessibilityLabel={`${plural(personalRecords, 'personal record', 'personal records')}, open activity details`}
            testID="insights-pr-row"
            style={styles.prRow}
          >
            <Ionicons name="trending-up-outline" size={19} color={P.positive} />
            <View style={styles.grow}>
              <Text style={styles.prTitle}>
                {plural(personalRecords, 'personal record', 'personal records')}
              </Text>
              <Muted>Recorded milestones this year</Muted>
            </View>
            <Ionicons name="chevron-forward" size={15} color={P.positive} />
          </Pressable>
        </>
      ) : null}
    </OverviewCard>
  );
};

const styles = StyleSheet.create({
  gap: { marginTop: 10 },
  main: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 14 },
  grow: { flex: 1, minWidth: 0 },
  weekChart: { width: 132, aspectRatio: 145 / 90 },
  note: { marginTop: 11, fontFamily: Fonts.urbanist.regular, fontSize: 11, color: P.trainingNote },
  yearMain: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
  },
  right: { alignItems: 'flex-end' },
  delta: { fontFamily: Fonts.urbanist.bold, fontSize: 24, letterSpacing: -0.6, color: P.delta },
  yearChart: { marginTop: 11 },
  divider: { marginVertical: 13 },
  prRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  prTitle: { fontFamily: Fonts.urbanist.semiBold, fontSize: 13, color: P.target },
});
