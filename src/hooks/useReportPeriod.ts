import { useCallback, useMemo, useState } from 'react';
import { useDailyLog } from '@/context';
import {
  PeriodDay,
  PeriodRange,
  ReportTimeframe,
  buildPeriodRange,
  defaultSelectedIndex,
  formatReportRangeLabel,
  toReportBuckets,
} from '@/services/insights/periodRange';

export interface ReportPeriod {
  /** 0 is the period holding today, -1 the one before, and so on */
  offset: number;
  range: PeriodRange;
  /** What the report charts plot: days (weekly), 4-5 day blocks (monthly) or months (yearly) */
  buckets: PeriodDay[];
  /** 'Sep 28 – Oct 4, 2026', 'November 2026' or '2026' */
  label: string;
  canGoForward: boolean;
  goPrev: () => void;
  goNext: () => void;
  /** The bucket holding today, or the last one of a past period */
  defaultIndex: number;
}

/**
 * The period of a per-tracker report (Water, Steps, Weight): the same buckets Insights uses,
 * grouped for the report charts. The offset returns to the current period when the timeframe
 * changes. The screen owns `timeframe` and its Pro gate (useProGate).
 */
export function useReportPeriod(timeframe: ReportTimeframe): ReportPeriod {
  const { dailyLogs, todayStr } = useDailyLog();
  // Remembers which timeframe the offset belongs to, so switching timeframe resets it to 0
  const [state, setState] = useState({ timeframe, offset: 0 });
  if (state.timeframe !== timeframe) setState({ timeframe, offset: 0 });
  const offset = state.timeframe === timeframe ? state.offset : 0;

  const range = useMemo(
    () => buildPeriodRange(timeframe, offset, todayStr, dailyLogs),
    [timeframe, offset, todayStr, dailyLogs]
  );
  const buckets = useMemo(() => toReportBuckets(range), [range]);
  const label = useMemo(() => formatReportRangeLabel(range), [range]);
  const defaultIndex = useMemo(
    () => defaultSelectedIndex({ ...range, days: buckets }, todayStr),
    [range, buckets, todayStr]
  );

  const goPrev = useCallback(() => setState({ timeframe, offset: offset - 1 }), [timeframe, offset]);
  const goNext = useCallback(() => {
    if (offset < 0) setState({ timeframe, offset: offset + 1 });
  }, [timeframe, offset]);

  return {
    offset,
    range,
    buckets,
    label,
    canGoForward: range.canGoForward,
    goPrev,
    goNext,
    defaultIndex,
  };
}
