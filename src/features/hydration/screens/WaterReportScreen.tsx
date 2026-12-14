import React, { useState, useMemo } from 'react';
import { useDailyLog, useGoals } from '@/context';
import { resolveGoals } from '@/services/domain/goals';
import { ReportTimeframe, resolveSelectedIndex } from '@/services/insights/periodRange';
import { useReportPeriod } from '@/hooks/useReportPeriod';
import { ReportFrame } from '@/components/report/ReportFrame';
import { DrinkCompletionCard } from '../components/DrinkCompletionCard';
import { HydrateVolumeCard } from '../components/HydrateVolumeCard';
import { DrinkTypesCard } from '../components/DrinkTypesCard';
import { computeHydrationAnalytics } from '../services/hydrationAnalytics';
import { Colors } from '@/theme/colors';

export interface WaterReportScreenProps {
  onBack: () => void;
}

export const WaterReportScreen: React.FC<WaterReportScreenProps> = ({ onBack }) => {
  const { dailyLogs } = useDailyLog();
  const { userGoals } = useGoals();
  const dailyWaterGoal = resolveGoals(userGoals).waterGoalMl;

  const [timeframe, setTimeframe] = useState<ReportTimeframe>('weekly');
  const period = useReportPeriod(timeframe);

  // null = the bucket holding today (or the last one of a past period)
  const [selectedDayIndex, setSelectedDayIndex] = useState<number | null>(null);
  const [selectedHydrateDayIndex, setSelectedHydrateDayIndex] = useState<number | null>(null);

  const {
    waterCompletionDays,
    hydrateDays,
    drinkTypesBreakdown,
    totalDrinkVolume,
    avgCompletionPct,
  } = useMemo(
    () => computeHydrationAnalytics(period.buckets, dailyLogs, dailyWaterGoal),
    [period.buckets, dailyLogs, dailyWaterGoal]
  );

  const handleChangeTimeframe = (newTimeframe: ReportTimeframe) => {
    setTimeframe(newTimeframe);
    setSelectedDayIndex(null);
    setSelectedHydrateDayIndex(null);
  };

  const count = period.buckets.length;
  const safeCompIndex = resolveSelectedIndex(selectedDayIndex, period.defaultIndex, count);
  const safeHydrateIndex = resolveSelectedIndex(
    selectedHydrateDayIndex,
    period.defaultIndex,
    count
  );

  return (
    <ReportFrame
      title="Report"
      backLabel="Back to Water Tracker"
      onBack={onBack}
      timeframe={timeframe}
      onTimeframeChange={handleChangeTimeframe}
      period={period}
    >
      <DrinkCompletionCard
        days={waterCompletionDays}
        selectedIndex={safeCompIndex}
        onSelectDay={setSelectedDayIndex}
        activeColor={Colors.water}
        defaultChartType="bar"
      />

      <HydrateVolumeCard
        days={hydrateDays}
        selectedIndex={safeHydrateIndex}
        onSelectDay={setSelectedHydrateDayIndex}
        activeColor={Colors.water}
        defaultChartType="line"
      />

      <DrinkTypesCard
        breakdown={drinkTypesBreakdown}
        totalIntakeMl={totalDrinkVolume}
        centerPct={avgCompletionPct}
      />
    </ReportFrame>
  );
};
