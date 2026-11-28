import { act, renderHook } from '@testing-library/react-native';
import { ReportTimeframe } from '@/services/insights/periodRange';
import { useReportPeriod } from '../useReportPeriod';

// Wednesday 18 November 2026
jest.mock('@/context', () => ({
  useDailyLog: () => ({ dailyLogs: {}, todayStr: '2026-11-18' }),
}));

describe('useReportPeriod', () => {
  it('starts on the current week with today selected by default', async () => {
    const { result } = await renderHook(() => useReportPeriod('weekly'));
    expect(result.current.offset).toBe(0);
    expect(result.current.buckets.map(b => b.dateStr)[0]).toBe('2026-11-16');
    expect(result.current.defaultIndex).toBe(2);
    expect(result.current.label).toBe('Nov 16 – 22, 2026');
    expect(result.current.canGoForward).toBe(false);
  });

  it('walks back and forward by whole periods and never past the current one', async () => {
    const { result } = await renderHook(() => useReportPeriod('weekly'));
    await act(async () => result.current.goNext());
    expect(result.current.offset).toBe(0);

    await act(async () => result.current.goPrev());
    await act(async () => result.current.goPrev());
    expect(result.current.offset).toBe(-2);
    expect(result.current.buckets[0].dateStr).toBe('2026-11-02');
    expect(result.current.canGoForward).toBe(true);
    // a past week selects its last day
    expect(result.current.defaultIndex).toBe(6);

    await act(async () => result.current.goNext());
    expect(result.current.offset).toBe(-1);
  });

  it('resets the offset when switching away and back without navigating', async () => {
    const { result, rerender } = await renderHook(
      ({ tf }: { tf: ReportTimeframe }) => useReportPeriod(tf),
      { initialProps: { tf: 'weekly' as ReportTimeframe } }
    );
    await act(async () => result.current.goPrev());
    await rerender({ tf: 'monthly' });
    await rerender({ tf: 'weekly' });
    expect(result.current.offset).toBe(0);
  });

  it('returns to the current period when the timeframe changes', async () => {
    const { result, rerender } = await renderHook(
      ({ tf }: { tf: ReportTimeframe }) => useReportPeriod(tf),
      { initialProps: { tf: 'weekly' as ReportTimeframe } }
    );
    await act(async () => result.current.goPrev());
    expect(result.current.offset).toBe(-1);

    await rerender({ tf: 'monthly' });
    expect(result.current.offset).toBe(0);
    expect(result.current.label).toBe('November 2026');
    // 4-5 week blocks, the one holding the 18th is the third
    expect(result.current.buckets).toHaveLength(5);
    expect(result.current.defaultIndex).toBe(2);
  });

  it('groups a year into its twelve months', async () => {
    const { result } = await renderHook(() => useReportPeriod('yearly'));
    expect(result.current.buckets).toHaveLength(12);
    expect(result.current.label).toBe('2026');
    expect(result.current.defaultIndex).toBe(10);
  });
});
