import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';

import { CalorieWeekSection } from '../CalorieWeekSection';
import type { CalorieSeries } from '@/services/insights/metricSeries.types';
import type { PeriodDay } from '@/services/insights/periodRange';
import type { SeriesSummary } from '@/services/insights/seriesSummary';

jest.mock('@expo/vector-icons', () => ({ Ionicons: 'Ionicons' }));

const NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const AXIS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const DAYS: PeriodDay[] = NAMES.map((n, i) => ({
  dateStr: `2026-11-${16 + i}`,
  dayNum: 16 + i,
  dayName: n,
  axisLabel: AXIS[i],
  tooltipLabel: n,
  tooltipTitle: n,
}));
const TODAY = '2026-11-19'; // Thursday

const summary = (over: Partial<SeriesSummary> = {}): SeriesSummary => ({
  avg: 1900,
  diff: -100,
  hits: 2,
  elapsed: 4,
  logged: 3,
  completeBuckets: 3,
  partialToday: false,
  max: 2100,
  min: 1700,
  ...over,
});

const series = (over: Partial<CalorieSeries> = {}): CalorieSeries =>
  ({
    metric: 'calories',
    values: [1900, 0, 2100, 380, 0, 0, 0],
    hasData: true,
    elapsed: 4,
    goal: 1894,
    summary: summary(),
    ...over,
  }) as CalorieSeries;

const base = {
  days: DAYS,
  todayStr: TODAY,
  rangeLabel: '16–22 Nov',
  change: null,
  onDetails: jest.fn(),
};

describe('CalorieWeekSection', () => {
  beforeEach(() => jest.clearAllMocks());

  it('shows the average, unit, sub line and takeaway', async () => {
    const screen = await render(<CalorieWeekSection {...base} series={series()} />);
    expect(screen.getByText('Calories · 16–22 Nov')).toBeTruthy();
    expect(screen.getByText('1,900')).toBeTruthy();
    expect(screen.getByText('kcal a day')).toBeTruthy();
    expect(screen.getByText('Average of 3 logged days · goal 1,894')).toBeTruthy();
    expect(screen.getByText('2 of 3 days in your zone.')).toBeTruthy();
    expect(screen.getByText(/Your average is in your zone\./)).toBeTruthy();
    expect(screen.getByText('Goal zone 1,705–2,083')).toBeTruthy();
  });

  it('uses singular day and the partial-today wording', async () => {
    const screen = await render(
      <CalorieWeekSection
        {...base}
        series={series({ summary: summary({ partialToday: true, logged: 1, hits: 1 }) })}
      />
    );
    expect(screen.getByText('kcal so far today')).toBeTruthy();
    expect(screen.getByText('Logged so far today · goal 1,894')).toBeTruthy();
    expect(screen.getByText('So far today.')).toBeTruthy();
    const single = await render(
      <CalorieWeekSection {...base} series={series({ summary: summary({ logged: 1, hits: 1 }) })} />
    );
    expect(single.getByText('Average of 1 logged day · goal 1,894')).toBeTruthy();
  });

  it('shows the week-on-week change only when there is one', async () => {
    const none = await render(<CalorieWeekSection {...base} series={series()} />);
    expect(none.queryByText(/vs last week/)).toBeNull();
    const up = await render(
      <CalorieWeekSection
        {...base}
        series={series()}
        change={{ direction: 'up', text: 'Up 12% vs last week' }}
      />
    );
    expect(up.getByText('12% vs last week')).toBeTruthy();
    const same = await render(
      <CalorieWeekSection
        {...base}
        series={series()}
        change={{ direction: 'same', text: 'Same as last week' }}
      />
    );
    expect(same.queryByText(/vs last week/)).toBeNull();
  });

  it('opens details', async () => {
    const screen = await render(<CalorieWeekSection {...base} series={series()} />);
    await fireEvent.press(screen.getByLabelText('Calories details'));
    expect(base.onDetails).toHaveBeenCalledTimes(1);
  });

  it('describes the chart for screen readers and labels today', async () => {
    const screen = await render(<CalorieWeekSection {...base} series={series()} />);
    const chart = screen.getByRole('image');
    const label = chart.props.accessibilityLabel as string;
    expect(label).toContain('Tue not logged');
    expect(label).toContain('Thu 380 kcal');
    expect(label).toContain('goal zone 1,705 to 2,083');
    expect(label).not.toContain('Fri');
    expect(screen.getByText('Today')).toBeTruthy();
  });

  it('renders the empty state with an action', async () => {
    const onPress = jest.fn();
    const screen = await render(
      <CalorieWeekSection
        {...base}
        series={series({ hasData: false, summary: null, values: [0, 0, 0, 0, 0, 0, 0] })}
        empty={{ message: 'Your week starts here', hint: 'Log a meal.', action: { label: 'Log food', onPress } }}
      />
    );
    expect(screen.getByText('Your week starts here')).toBeTruthy();
    expect(screen.queryByRole('image')).toBeNull();
    await fireEvent.press(screen.getByLabelText('Log food'));
    expect(onPress).toHaveBeenCalled();
  });
});
