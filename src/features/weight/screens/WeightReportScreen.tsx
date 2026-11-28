import React, { useState, useMemo } from 'react';
import { Colors } from '@/theme/colors';
import { useDailyLog, useGoals } from '@/context';
import { resolveGoals } from '@/services/domain/goals';
import { ReportTimeframe, resolveSelectedIndex } from '@/services/insights/periodRange';
import { useReportPeriod } from '@/hooks/useReportPeriod';
import { ReportFrame, ReportFrameLayout } from '@/components/report/ReportFrame';
import { WeightSummaryCard } from '../components/WeightSummaryCard';
import { WeightTrendCard } from '../components/WeightTrendCard';
import { BMIGaugeCard } from '../components/BMIGaugeCard';
import { computeWeightAnalytics } from '../services/weightAnalytics';

export interface WeightReportScreenProps {
  onBack: () => void;
}

const REPORT_LAYOUT: ReportFrameLayout = {
  contentStyle: { paddingHorizontal: 20, paddingTop: 14 },
  dateNavStyle: { paddingHorizontal: 4, marginBottom: 16 },
  disabledArrowOpacity: 0.4,
};

export const WeightReportScreen: React.FC<WeightReportScreenProps> = ({ onBack }) => {
  const { dailyLogs } = useDailyLog();
  const { userGoals } = useGoals();

  const unit = userGoals.weightUnit || 'kg';

  const [timeframe, setTimeframe] = useState<ReportTimeframe>('weekly');
  const period = useReportPeriod(timeframe);

  // null = the bucket holding today (or the last one of a past period)
  const [selectedTrendIndex, setSelectedTrendIndex] = useState<number | null>(null);

  const { trendItems, periodSummaryData } = useMemo(() => {
    const { weightTrendDays, weightSummary } = computeWeightAnalytics(
      period.buckets,
      dailyLogs,
      resolveGoals(userGoals).currentWeightKg,
      userGoals,
      unit
    );
    return {
      // The yearly chart numbers its months 1-12 (the other reports print Jan-Dec)
      trendItems:
        timeframe === 'yearly'
          ? weightTrendDays.map((d, i) => ({ ...d, dayNum: i + 1 }))
          : weightTrendDays,
      periodSummaryData: weightSummary,
    };
  }, [period.buckets, dailyLogs, userGoals, unit, timeframe]);

  const safeTrendIndex = resolveSelectedIndex(
    selectedTrendIndex,
    period.defaultIndex,
    trendItems.length
  );

  const handleChangeTimeframe = (newTimeframe: ReportTimeframe) => {
    setTimeframe(newTimeframe);
    setSelectedTrendIndex(null);
  };

  return (
    <ReportFrame
      title="Weight Report"
      backLabel="Back to Weight Tracker"
      onBack={onBack}
      timeframe={timeframe}
      onTimeframeChange={handleChangeTimeframe}
      period={period}
      layout={REPORT_LAYOUT}
    >
      <WeightSummaryCard data={periodSummaryData} activeColor={Colors.weight} />

      <WeightTrendCard
        days={trendItems}
        selectedIndex={safeTrendIndex}
        onSelectDay={setSelectedTrendIndex}
        targetWeightKg={userGoals.targetWeightKg}
        unit={unit}
        activeColor={Colors.weight}
        defaultChartType="line"
      />

      {userGoals.heightCm ? (
        <BMIGaugeCard
          weightKg={periodSummaryData.currentWeightKg ?? resolveGoals(userGoals).currentWeightKg}
          heightCm={userGoals.heightCm}
          unit={unit}
        />
      ) : null}
    </ReportFrame>
  );
};
