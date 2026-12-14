import React from 'react';
import { View, StyleSheet } from 'react-native';
import { InsightsPalette as P } from '@/theme/colors';
import type { YearOverview } from '@/features/insights/services/yearOverview';
import type { InsightMetric } from '@/services/insights/metricSeries.types';
import { CALORIE_ZONE_FRACTION } from '@/services/insights/seriesSummary';
import { fmtInt, fmtLitres } from '@/utils/format';
import { SectionTitle } from './OverviewParts';
import { InsightCardBoundary } from './InsightCardBoundary';
import { YearConsistencyCard } from './YearConsistencyCard';
import { PeriodBarsCard } from './PeriodBarsCard';
import { YearMovementCard } from './YearMovementCard';
import { YearTrainingCard } from './PeriodTrainingCard';
import { PeriodWeightCard, type PeriodWeightCardProps } from './PeriodWeightCard';
import {
  MONTH_AXIS,
  NARROW_AXIS_MONTHS,
  YEAR_HYDRATION_VIEW,
  YEAR_NARROW_STYLE,
  YEAR_NUTRITION_VIEW,
} from './chartConfig';

export interface YearSectionsProps {
  data: YearOverview;
  isCurrent: boolean;
  weight: Omit<PeriodWeightCardProps, 'timeframe' | 'onPress'>;
  onSelectMonth: (monthIndex: number) => void;
  onOpenDetails: (metric: InsightMetric) => void;
  /** The training card opens the training progress screen */
  onOpenTraining: () => void;
  /** A card that failed gets a fresh try when this changes (another year) */
  resetKey?: string;
}

const axisOf = (i: number) => (NARROW_AXIS_MONTHS.includes(i) ? MONTH_AXIS[i] : null);

/** Everything under the Year hero: month grid, everyday balance, movement, training, journey. */
export const YearSections: React.FC<YearSectionsProps> = ({
  data,
  isCurrent,
  weight,
  onSelectMonth,
  onOpenDetails,
  onOpenTraining,
  resetKey,
}) => {
  const { nutrition, hydration, movement, training } = data;
  return (
    <>
      <SectionTitle title="A year of showing up" subtitle="See how your logging habits evolved." />
      <InsightCardBoundary card="consistency" resetKey={resetKey}>
        <YearConsistencyCard
          coverage={data.coverage}
          habitDays={data.habitDays}
          partialMonth={data.partialMonth}
          onSelectMonth={onSelectMonth}
        />
      </InsightCardBoundary>

      <SectionTitle
        title="Everyday balance"
        subtitle="Your recorded daily habits across the year."
      />
      <View style={styles.grid}>
        <InsightCardBoundary card="nutrition" compact style={styles.flex} resetKey={resetKey}>
          <PeriodBarsCard
            category="nutrition"
            icon="restaurant-outline"
            title="Nutrition"
            value={nutrition.avg === null ? '–' : fmtInt(nutrition.avg)}
            unit="kcal"
            caption="Daily logged average"
            footer={`Goal · ${fmtInt(nutrition.goal)} kcal/day`}
            label="Nutrition details"
            testID="insights-card-nutrition"
            onPress={() => onOpenDetails('calories')}
            chart={{
              view: YEAR_NUTRITION_VIEW,
              barStyle: YEAR_NARROW_STYLE,
              buckets: nutrition.values.map((v, i) => ({
                axis: axisOf(i),
                value: v,
                describe: `${MONTH_AXIS[i]}: ${fmtInt(v ?? 0)} kcal`,
              })),
              goal: nutrition.goal,
              zoneFraction: CALORIE_ZONE_FRACTION,
              axisColor: P.chartAxis,
              axisSize: 7,
              zoneRx: 2,
              partialIndex: data.partialMonth,
              testID: 'insights-nutrition-chart',
              accessibilityLabel: 'Average calories per logged day by month',
            }}
          />
        </InsightCardBoundary>
        <InsightCardBoundary card="hydration" compact style={styles.flex} resetKey={resetKey}>
          <PeriodBarsCard
            category="hydration"
            tone="tint"
            icon="water-outline"
            title="Hydration"
            value={hydration.avgMl === null ? '–' : fmtLitres(hydration.avgMl, 1)}
            unit="L"
            caption="Daily logged average"
            footer={`Goal · ${fmtLitres(hydration.goalMl, 1)} L/day`}
            label="Hydration details"
            testID="insights-card-hydration"
            onPress={() => onOpenDetails('water')}
            chart={{
              view: YEAR_HYDRATION_VIEW,
              barStyle: YEAR_NARROW_STYLE,
              buckets: hydration.values.map((v, i) => ({
                axis: axisOf(i),
                value: v,
                describe: `${MONTH_AXIS[i]}: ${fmtLitres(v ?? 0, 1)} L`,
              })),
              goal: hydration.goalMl,
              zoneFraction: 0,
              axisColor: P.chartAxis,
              axisSize: 7,
              zoneRx: 2,
              partialIndex: data.partialMonth,
              testID: 'insights-hydration-chart',
              accessibilityLabel: 'Average water per logged day by month',
            }}
          />
        </InsightCardBoundary>
      </View>

      <SectionTitle title="Keep moving" subtitle="The small efforts that add up." />
      <InsightCardBoundary card="movement" resetKey={resetKey}>
        <YearMovementCard
          avg={movement.avg}
          goal={movement.goal}
          hits={movement.hits}
          logged={movement.logged}
          totalSteps={movement.totalSteps}
          values={movement.values}
          partialMonth={data.partialMonth}
          onPress={() => onOpenDetails('steps')}
        />
      </InsightCardBoundary>
      {training ? (
        <InsightCardBoundary card="training" resetKey={resetKey}>
          <YearTrainingCard
            count={training.count}
            label={`Workouts ${isCurrent ? 'this' : 'that'} year`}
            values={training.values}
            monthsTrained={training.monthsTrained}
            elapsedMonths={training.elapsedMonths}
            personalRecords={training.personalRecords}
            partialMonth={data.partialMonth}
            onPress={onOpenTraining}
          />
        </InsightCardBoundary>
      ) : null}

      <SectionTitle title="Your journey" subtitle="Change happens over time." />
      <InsightCardBoundary card="body" resetKey={resetKey}>
        <PeriodWeightCard timeframe="yearly" {...weight} onPress={() => onOpenDetails('weight')} />
      </InsightCardBoundary>
    </>
  );
};

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', gap: 10 },
  flex: { flex: 1 },
});
