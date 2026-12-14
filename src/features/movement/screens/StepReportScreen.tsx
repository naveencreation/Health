import React, { useState, useMemo } from 'react';
import { useBackHandler } from '@/navigation/OverlayContext';
import { useDailyLog, useGoals } from '@/context';
import { resolveGoals } from '@/services/domain/goals';
import { ReportTimeframe, resolveSelectedIndex } from '@/services/insights/periodRange';
import { useReportPeriod } from '@/hooks/useReportPeriod';
import { ReportFrame, ReportFrameLayout } from '@/components/report/ReportFrame';
import { StepCompletionCard } from '../components/StepCompletionCard';
import { StepCalorieBurnCard } from '../components/StepCalorieBurnCard';
import { StepTimeDurationCard } from '../components/StepTimeDurationCard';
import { StepTotalSummaryCard } from '../components/StepTotalSummaryCard';
import { computeAllTimeStepSummary, computeMovementAnalytics } from '../services/movementAnalytics';
import { Colors } from '@/theme/colors';

export interface StepReportScreenProps {
  onBack: () => void;
}

const REPORT_LAYOUT: ReportFrameLayout = {
  maxWidth: 480,
  headerStyle: { paddingHorizontal: 16, paddingTop: 0, paddingBottom: 12 },
  contentStyle: { paddingHorizontal: 16 },
};

export const StepReportScreen: React.FC<StepReportScreenProps> = ({ onBack }) => {
  const { dailyLogs } = useDailyLog();
  const { userGoals } = useGoals();
  const dailyStepGoal = resolveGoals(userGoals).stepGoal;

  const [timeframe, setTimeframe] = useState<ReportTimeframe>('weekly');
  const period = useReportPeriod(timeframe);

  // (null = the bucket holding today, or the last one of a past period)
  const [selectedStepIndex, setSelectedStepIndex] = useState<number | null>(null);
  const [selectedCalorieIndex, setSelectedCalorieIndex] = useState<number | null>(null);
  const [selectedTimeIndex, setSelectedTimeIndex] = useState<number | null>(null);

  // Android back closes the report
  useBackHandler(true, onBack);

  const { stepDays, calorieBurnDays, timeDays, periodAverages } = useMemo(
    () => computeMovementAnalytics(period.buckets, dailyLogs, dailyStepGoal),
    [period.buckets, dailyLogs, dailyStepGoal]
  );
  const allTimeSummary = useMemo(() => computeAllTimeStepSummary(dailyLogs), [dailyLogs]);

  const handleChangeTimeframe = (newTimeframe: ReportTimeframe) => {
    setTimeframe(newTimeframe);
    setSelectedStepIndex(null);
    setSelectedCalorieIndex(null);
    setSelectedTimeIndex(null);
  };

  const count = period.buckets.length;
  const safeStepIndex = resolveSelectedIndex(selectedStepIndex, period.defaultIndex, count);
  const safeCalorieIndex = resolveSelectedIndex(selectedCalorieIndex, period.defaultIndex, count);
  const safeTimeIndex = resolveSelectedIndex(selectedTimeIndex, period.defaultIndex, count);

  return (
    <ReportFrame
      title="Step Report"
      backLabel="Back to Step History"
      onBack={onBack}
      timeframe={timeframe}
      onTimeframeChange={handleChangeTimeframe}
      period={period}
      layout={REPORT_LAYOUT}
    >
      <StepTotalSummaryCard
        totalSteps={allTimeSummary.totalSteps}
        totalDurationMinutes={allTimeSummary.totalDurationMinutes}
        totalCalories={allTimeSummary.totalCalories}
        totalDistanceKm={allTimeSummary.totalDistanceKm}
      />

      <StepCompletionCard
        days={stepDays}
        selectedIndex={safeStepIndex}
        onSelectDay={setSelectedStepIndex}
        stepGoal={dailyStepGoal}
        activeColor={Colors.steps}
        defaultChartType="bar"
      />

      <StepCalorieBurnCard
        days={calorieBurnDays}
        selectedIndex={safeCalorieIndex}
        onSelectDay={setSelectedCalorieIndex}
        activeColor={Colors.steps}
        defaultChartType="bar"
        periodDailyAvgCalories={periodAverages.avgCalories}
      />

      <StepTimeDurationCard
        days={timeDays}
        selectedIndex={safeTimeIndex}
        onSelectDay={setSelectedTimeIndex}
        activeColor={Colors.steps}
        defaultChartType="bar"
        periodDailyAvgMinutes={periodAverages.avgDurationMinutes}
      />
    </ReportFrame>
  );
};

export default StepReportScreen;
