import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import { StepHistoryCard } from '../StepHistoryCard';
import { StepLogEntry } from '@/types';

jest.mock('react-native-reanimated', () => {
  const ReactNative = require('react-native');
  return {
    __esModule: true,
    default: {
      View: ReactNative.View,
      createAnimatedComponent: (c: any) => c,
    },
    useSharedValue: (value: number) => ({ value }),
    useAnimatedStyle: (factory: () => unknown) => factory(),
    useAnimatedProps: (factory: () => unknown) => factory(),
    FadeIn: { duration: () => ({}) },
    FadeOut: { duration: () => ({}) },
  };
});

jest.mock('@expo/vector-icons', () => ({
  Ionicons: 'Ionicons',
}));

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 44, bottom: 34, left: 0, right: 0 }),
}));

jest.mock('../../screens/StepReportScreen', () => ({
  StepReportScreen: () => null,
}));

describe('StepHistoryCard', () => {
  const mockEntries: StepLogEntry[] = [
    {
      id: 'step_1',
      steps: 850,
      durationMinutes: 8,
      caloriesBurned: 40,
      distanceKm: 0.7,
      loggedAt: '2026-10-02T08:30:00.000Z',
    },
    {
      id: 'step_2',
      steps: 950,
      durationMinutes: 9,
      caloriesBurned: 45,
      distanceKm: 0.8,
      loggedAt: '2026-10-02T12:30:00.000Z',
    },
    {
      id: 'step_3',
      steps: 1200,
      durationMinutes: 12,
      caloriesBurned: 60,
      distanceKm: 1.0,
      loggedAt: '2026-10-02T16:30:00.000Z',
    },
    {
      id: 'step_4',
      steps: 800,
      durationMinutes: 7,
      caloriesBurned: 38,
      distanceKm: 0.6,
      loggedAt: '2026-10-02T19:30:00.000Z',
    },
  ];

  const logsWith = (entries: StepLogEntry[], steps = 0) => ({
    '2026-10-02': {
      date: '2026-10-02',
      meals: [],
      waterMl: 0,
      activities: [],
      steps,
      stepEntries: entries,
    },
  });

  test('renders header, date subtitle, and 4 session rows matching sample', async () => {
    const { getByText, getAllByRole } = await render(
      <StepHistoryCard dateStr="2026-10-02" dailyLogs={logsWith(mockEntries, 3800)} />
    );

    // Header & Subtitle
    expect(getByText('History')).toBeTruthy();
    expect(getByText('View all')).toBeTruthy();
    expect(getByText(/2026/)).toBeTruthy();
    expect(getByText(/3,800 steps · 4 sessions/)).toBeTruthy();

    // 4 sample rows data
    expect(getByText('850')).toBeTruthy();
    // The time lives in the timeline column, not the detail line
    expect(getByText('8 min · 40 kcal · 0.7 km')).toBeTruthy();

    expect(getByText('950')).toBeTruthy();
    expect(getByText(/9 min · 45 kcal · 0.8 km/)).toBeTruthy();

    expect(getByText('1,200')).toBeTruthy();
    expect(getByText(/12 min · 60 kcal · 1.0 km/)).toBeTruthy();

    expect(getByText('800')).toBeTruthy();
    expect(getByText(/7 min · 38 kcal · 0.6 km/)).toBeTruthy();

    // Action buttons (View All + 4 kebab buttons = 5 buttons)
    const buttons = getAllByRole('button');
    expect(buttons.length).toBeGreaterThanOrEqual(5);
  });

  test('subtitle shows the day total, not the entry sum', async () => {
    const { getByText } = await render(
      <StepHistoryCard dateStr="2026-10-02" dailyLogs={logsWith(mockEntries, 4100)} />
    );
    expect(getByText(/4,100 steps · 4 sessions/)).toBeTruthy();
  });

  test('synthesizes sessions cleanly when the day has a total but no entries', async () => {
    const { getByText } = await render(
      <StepHistoryCard dateStr="2026-10-02" dailyLogs={logsWith([], 1269)} />
    );

    expect(getByText('History')).toBeTruthy();
    expect(getByText('View all')).toBeTruthy();
    expect(getByText(/not recorded sessions/)).toBeTruthy();
  });

  test('renders empty state when totalSteps is 0 and no entries', async () => {
    const { getByText } = await render(
      <StepHistoryCard dateStr="2026-10-02" dailyLogs={logsWith([], 0)} />
    );

    expect(getByText('No step records yet')).toBeTruthy();
  });

  test('forwards the card date to onDeleteEntry from the popover', async () => {
    const onDelete = jest.fn();
    const manual = mockEntries.map(e => ({ ...e, source: 'manual' as const }));
    const { getAllByLabelText, getByText } = await render(
      <StepHistoryCard
        dateStr="2026-10-02"
        dailyLogs={logsWith(manual, 3800)}
        onDeleteEntry={onDelete}
      />
    );

    fireEvent.press(getAllByLabelText('Delete step session')[0]);
    await waitFor(() => expect(getByText('Delete')).toBeTruthy());
    fireEvent.press(getByText('Delete'));

    expect(onDelete).toHaveBeenCalledWith(expect.objectContaining({ id: 'step_1' }), '2026-10-02');
  });

  test('shows a delete button only on sessions that can be deleted', async () => {
    const mixed: StepLogEntry[] = [
      { ...mockEntries[0], source: 'manual' },
      { ...mockEntries[1], source: 'health_connect' },
      { ...mockEntries[2], source: 'health_connect' },
      { ...mockEntries[3], source: 'manual' },
    ];
    const { getAllByLabelText } = await render(
      <StepHistoryCard dateStr="2026-10-02" dailyLogs={logsWith(mixed, 3800)} />
    );

    expect(getAllByLabelText('Delete step session')).toHaveLength(2);
  });

  test('opens View all modal when View all button is pressed', async () => {
    const { getByText } = await render(
      <StepHistoryCard dateStr="2026-10-02" dailyLogs={logsWith(mockEntries, 3800)} />
    );

    fireEvent.press(getByText('View all'));
    await waitFor(() => {
      expect(getByText('Step history')).toBeTruthy();
    });
  });
});
