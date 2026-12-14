import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';

import { GoalWeekSection } from '../GoalWeekSection';
import type { PeriodDay } from '@/services/insights/periodRange';
import type { SeriesSummary } from '@/services/insights/seriesSummary';
import { Colors } from '@/theme/colors';
import { fmtInt } from '@/utils/format';

jest.mock('@expo/vector-icons', () => ({ Ionicons: 'Ionicons' }));

const NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const DAYS: PeriodDay[] = NAMES.map((n, i) => ({
  dateStr: `2026-11-${16 + i}`,
  dayNum: 16 + i,
  dayName: n,
  axisLabel: n[0],
  tooltipLabel: n,
  tooltipTitle: n,
}));

const summary = (over: Partial<SeriesSummary> = {}): SeriesSummary => ({
  avg: 7800,
  diff: -200,
  hits: 1,
  elapsed: 4,
  logged: 3,
  completeBuckets: 3,
  partialToday: false,
  max: 9400,
  min: 6200,
  ...over,
});

const base = {
  label: 'Steps',
  values: [6200, 9400, 7800, 100, 0, 0, 0] as (number | null)[],
  goal: 8000,
  elapsed: 4,
  summary: summary(),
  days: DAYS,
  todayStr: '2026-11-19',
  color: Colors.steps,
  formatValue: fmtInt,
  unitPerDay: 'steps a day',
  unitSoFar: 'steps so far today',
  unitLabel: 'steps',
};

describe('GoalWeekSection', () => {
  it('shows the average, sub line and a goal takeaway', async () => {
    const screen = await render(<GoalWeekSection {...base} />);
    expect(screen.getByText('7,800')).toBeTruthy();
    expect(screen.getByText('steps a day')).toBeTruthy();
    expect(screen.getByText('Average of 3 logged days · goal 8,000 steps')).toBeTruthy();
    expect(screen.getByText('1 of 3 days hit your goal.')).toBeTruthy();
    expect(screen.getByText(/About 200 steps a day short of your goal\./)).toBeTruthy();
  });

  it('uses the so-far wording while only today is logged', async () => {
    const screen = await render(
      <GoalWeekSection {...base} summary={summary({ partialToday: true, logged: 1 })} />
    );
    expect(screen.getByText('steps so far today')).toBeTruthy();
    expect(screen.getByText('Logged so far today · goal 8,000 steps')).toBeTruthy();
    expect(screen.getByText(/Today is still in progress\./)).toBeTruthy();
  });

  it('describes the chart for screen readers', async () => {
    const screen = await render(<GoalWeekSection {...base} />);
    const label = screen.getByRole('image').props.accessibilityLabel as string;
    expect(label).toContain('Mon 6,200 steps');
    expect(label).not.toContain('Fri');
    expect(label).toContain('goal 8,000 steps');
  });

  it('shows the week-on-week change only when there is one', async () => {
    const none = await render(<GoalWeekSection {...base} />);
    expect(none.queryByText(/vs last week/)).toBeNull();

    const up = await render(
      <GoalWeekSection {...base} change={{ direction: 'up', text: 'Up 12% vs last week' }} />
    );
    expect(up.getByText('12% vs last week')).toBeTruthy();

    const down = await render(
      <GoalWeekSection {...base} change={{ direction: 'down', text: 'Down 10% vs last week' }} />
    );
    expect(down.getByText('10% vs last week')).toBeTruthy();

    const same = await render(
      <GoalWeekSection {...base} change={{ direction: 'same', text: 'Same as last week' }} />
    );
    expect(same.queryByText(/vs last week/)).toBeNull();

    const nothing = await render(<GoalWeekSection {...base} change={null} />);
    expect(nothing.queryByText(/vs last week/)).toBeNull();
  });

  it('shows the empty state and runs its action', async () => {
    const onPress = jest.fn();
    const screen = await render(
      <GoalWeekSection
        {...base}
        summary={null}
        empty={{ message: 'No steps this week', hint: 'Add some.', action: { label: 'Add steps', onPress } }}
      />
    );
    expect(screen.getByText('No steps this week')).toBeTruthy();
    expect(screen.queryByRole('image')).toBeNull();
    await fireEvent.press(screen.getByLabelText('Add steps'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
