import React from 'react';
import { View, StyleSheet } from 'react-native';
import { InsightsPalette as P } from '@/theme/colors';
import type { MonthOverview } from '@/features/insights/services/monthOverview';
import type { InsightMetric } from '@/services/insights/metricSeries.types';
import { CALORIE_ZONE_FRACTION } from '@/services/insights/seriesSummary';
import { fmtInt, fmtLitres } from '@/utils/format';
import { SectionTitle } from './OverviewParts';
import { InsightCardBoundary } from './InsightCardBoundary';
import { MonthConsistencyCard } from './MonthConsistencyCard';
import { PeriodBarsCard } from './PeriodBarsCard';
import { HydrationCard } from './HydrationCard';
import { MovementCard } from './MovementCard';
import { MonthTrainingCard } from './PeriodTrainingCard';
import { PeriodWeightCard, type PeriodWeightCardProps } from './PeriodWeightCard';
import { MONTH_CHUNK_STYLE, MONTH_CHUNK_VIEW } from './chartConfig';

export interface MonthSectionsProps {
  data: MonthOverview;
  isCurrent: boolean;
  /** Props of the weight card other than its timeframe and handler */
  weight: Omit<PeriodWeightCardProps, 'timeframe' | 'onPress'>;
  onOpenDetails: (metric: InsightMetric) => void;
  /** The training card opens the training progress screen */
  onOpenTraining: () => void;
  /** A card that failed gets a fresh try when this changes (another month) */
  resetKey?: string;
}

/** Everything under the Month hero: consistency, everyday balance, movement, training, journey. */
export const MonthSections: React.FC<MonthSectionsProps> = ({
  data,
  isCurrent,
  weight,
  onOpenDetails,
  onOpenTraining,
  resetKey,
}) => {
  const { nutrition, hydration, movement, training } = data;
  const sessionCount = training ? training.weeks.reduce((a, b) => a + b, 0) : 0;
  const hydrationLogged = hydration.avgMl === null ? 0 : 1;
  return (
    <>
      <SectionTitle title="Your consistency" subtitle="Every day is another opportunity." />
      <InsightCardBoundary card="consistency" resetKey={resetKey}>
        <MonthConsistencyCard
          key={data.calendar.cells[0]?.dateStr}
          calendar={data.calendar}
          daysInMonth={data.daysInMonth}
          habitDays={data.habitDays}
        />
      </InsightCardBoundary>

      <SectionTitle title="Everyday balance" subtitle="The little things that shape your health." />
      <View style={styles.grid}>
        <InsightCardBoundary card="nutrition" compact style={styles.flex} resetKey={resetKey}>
          <PeriodBarsCard
            key={`nutrition-${data.calendar.cells[0]?.dateStr}`}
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
              view: MONTH_CHUNK_VIEW,
              barStyle: MONTH_CHUNK_STYLE,
              buckets: nutrition.buckets.map(b => ({
                axis: b.label,
                value: b.value,
                describe: `${b.tooltip} · ${fmtInt(b.value ?? 0)} kcal/day`,
              })),
              goal: nutrition.goal,
              zoneFraction: CALORIE_ZONE_FRACTION,
              axisColor: P.chartAxis,
              axisSize: 7,
              zoneRx: 3,
              height: 86,
              testID: 'insights-nutrition-chart',
              accessibilityLabel: 'Average calories per logged day by week of the month',
            }}
          />
        </InsightCardBoundary>
        <InsightCardBoundary card="hydration" compact style={styles.flex} resetKey={resetKey}>
          <HydrationCard
            avgMl={hydration.avgMl}
            goalMl={hydration.goalMl}
            loggedBuckets={hydrationLogged}
            totalBuckets={data.daysInMonth}
            bucketNoun="days"
            footer={`${fmtLitres(hydration.totalMl, 1)} L recorded`}
            onPress={() => onOpenDetails('water')}
          />
        </InsightCardBoundary>
      </View>

      <SectionTitle title="Keep moving" subtitle="Every movement adds up." />
      <InsightCardBoundary card="movement" resetKey={resetKey}>
        <MovementCard
          avg={movement.avg}
          goal={movement.goal}
          hitFlags={Array.from({ length: movement.elapsed }, (_, i) => i < movement.hits)}
          loggedBuckets={movement.elapsed}
          ringTotal={movement.elapsed}
          mode="arc"
          ringCaption="Goal days"
          footer={{ label: 'Total steps', value: fmtInt(movement.totalSteps) }}
          onPress={() => onOpenDetails('steps')}
        />
      </InsightCardBoundary>
      {training ? (
        <InsightCardBoundary card="training" resetKey={resetKey}>
          <MonthTrainingCard
            count={sessionCount}
            label={`Workouts ${isCurrent ? 'this' : 'that'} month`}
            weeks={training.weeks}
            weeksWithTraining={training.weeksWithTraining}
            personalRecords={training.personalRecords}
            onPress={onOpenTraining}
          />
        </InsightCardBoundary>
      ) : null}

      <SectionTitle title="Your journey" subtitle="Look beyond the everyday numbers." />
      <InsightCardBoundary card="body" resetKey={resetKey}>
        <PeriodWeightCard timeframe="monthly" {...weight} onPress={() => onOpenDetails('weight')} />
      </InsightCardBoundary>
    </>
  );
};

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', gap: 10 },
  flex: { flex: 1 },
});
