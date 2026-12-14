import { useCallback, useMemo, useState } from 'react';
import { useDailyLog, useGoals } from '@/context';
import { useProGate } from '@/features/subscription';
import { fireHaptic } from '@/components/motion';
import {
  buildPeriodRange,
  type PeriodRange,
  type ReportTimeframe,
} from '@/services/insights/periodRange';
import { weekRangeLabel } from '@/services/insights/periodLabels';
import { periodWords } from '@/features/insights/services/detailShared';

export interface DetailPeriod {
  timeframe: ReportTimeframe;
  periodOffset: number;
  range: PeriodRange;
  prevRange: PeriodRange;
  periodLabel: string;
  periodWord: string;
  isCurrent: boolean;
  dailyLogs: ReturnType<typeof useDailyLog>['dailyLogs'];
  todayStr: string;
  userGoals: ReturnType<typeof useGoals>['userGoals'];
  /** Index of the tapped chart bar; reset whenever the period changes */
  selected: number | null;
  setSelected: (i: number | null) => void;
  changeTimeframe: (tf: ReportTimeframe) => Promise<void>;
  prev: () => void;
  next: () => void;
  goToCurrent: () => void;
  gate: ReturnType<typeof useProGate>;
}

/**
 * Timeframe, period offset and Pro gate shared by the detail pages. Both start on the exact period
 * the Insights screen was showing; changing them here never changes the overview. Month and Year are
 * Pro features and open the paywall instead.
 */
export function useDetailPeriod(
  initialOffset: number,
  initialTimeframe: ReportTimeframe = 'weekly'
): DetailPeriod {
  const { dailyLogs, todayStr } = useDailyLog();
  const { userGoals } = useGoals();
  const gate = useProGate();
  const [timeframe, setTimeframe] = useState<ReportTimeframe>(initialTimeframe);
  const [periodOffset, setPeriodOffset] = useState(() =>
    Math.min(0, Math.trunc(initialOffset) || 0)
  );
  const [selected, setSelected] = useState<number | null>(null);

  const range = useMemo(
    () => buildPeriodRange(timeframe, periodOffset, todayStr, dailyLogs),
    [timeframe, periodOffset, todayStr, dailyLogs]
  );
  const prevRange = useMemo(
    () => buildPeriodRange(timeframe, periodOffset - 1, todayStr, dailyLogs),
    [timeframe, periodOffset, todayStr, dailyLogs]
  );

  const { guardTimeframe } = gate;
  const changeTimeframe = useCallback(
    async (tf: ReportTimeframe) => {
      if (!(await guardTimeframe(tf))) return;
      if (tf === timeframe) return;
      fireHaptic('selection');
      setTimeframe(tf);
      setPeriodOffset(0);
      setSelected(null);
    },
    [guardTimeframe, timeframe]
  );

  const shift = useCallback(
    (delta: number) => {
      const target = Math.min(0, periodOffset + delta);
      if (target === periodOffset) return;
      fireHaptic('selection');
      setPeriodOffset(target);
      setSelected(null);
    },
    [periodOffset]
  );
  const goToCurrent = useCallback(() => {
    if (periodOffset === 0) return;
    fireHaptic('selection');
    setPeriodOffset(0);
    setSelected(null);
  }, [periodOffset]);

  const w = periodWords(timeframe);
  const isCurrent = periodOffset === 0;
  // Week reads 'This week', 'Last week' or '7 – 13 December 2026'; Month and Year print their name
  const periodLabel =
    timeframe !== 'weekly'
      ? range.label
      : isCurrent
        ? 'This week'
        : periodOffset === -1
          ? 'Last week'
          : weekRangeLabel(range.allDates, 'long');

  return {
    timeframe,
    periodOffset,
    range,
    prevRange,
    periodLabel,
    periodWord: w.period,
    isCurrent,
    dailyLogs,
    todayStr,
    userGoals,
    selected,
    setSelected,
    changeTimeframe,
    prev: () => shift(-1),
    next: () => shift(1),
    goToCurrent,
    gate,
  };
}
