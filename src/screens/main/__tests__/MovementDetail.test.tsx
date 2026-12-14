import mockAsyncStorage from '@react-native-async-storage/async-storage/jest/async-storage-mock';
jest.mock('@react-native-async-storage/async-storage', () => mockAsyncStorage);

import React from 'react';
import { render, fireEvent, act } from '@testing-library/react-native';

import { MovementDetail } from '../MovementDetail';
import { useDailyLog, useGoals } from '@/context';
import { usePro } from '@/features/subscription/hooks/usePro';
import { useOptionalOverlay } from '@/navigation/OverlayContext';
import { CoachLauncherProvider } from '@/navigation/CoachLauncherContext';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 40, bottom: 20, left: 0, right: 0 }),
  SafeAreaProvider: ({ children }: any) => children,
  SafeAreaView: ({ children }: any) => children,
}));

jest.mock('@expo/vector-icons', () => ({ Ionicons: 'Ionicons' }));

jest.mock('@/utils/haptics', () => ({
  haptics: {
    selection: jest.fn().mockResolvedValue(undefined),
    impactLight: jest.fn().mockResolvedValue(undefined),
  },
}));

jest.mock('@/context', () => ({ useDailyLog: jest.fn(), useGoals: jest.fn() }));
jest.mock('@/features/subscription/hooks/usePro', () => ({ usePro: jest.fn() }));
jest.mock('@/navigation/OverlayContext', () => ({
  ...jest.requireActual('@/navigation/OverlayContext'),
  useOptionalOverlay: jest.fn(),
}));

const TODAY = '2026-11-18'; // Wednesday; the week is Mon 16 - Sun 22

const mockUserGoals = {
  dailyCalorieBudget: 2000,
  targetProtein: 90,
  targetCarbs: 230,
  targetFat: 65,
  stepGoal: 8000,
  waterGoalMl: 2500,
  currentWeightKg: 72.5,
  targetWeightKg: 68,
  heightCm: 175,
  weightUnit: 'kg',
};

const day = (date: string, steps: number) => ({
  date,
  meals: [],
  activities: [],
  waterMl: 0,
  steps,
});

const weekLogs = {
  '2026-11-16': day('2026-11-16', 6200),
  '2026-11-17': day('2026-11-17', 9400),
  '2026-11-18': day('2026-11-18', 11240),
};

const setLogs = (logs: Record<string, unknown>) =>
  (useDailyLog as jest.Mock).mockReturnValue({ todayStr: TODAY, dailyLogs: logs });

const renderPage = (props: Partial<React.ComponentProps<typeof MovementDetail>> = {}) =>
  render(<MovementDetail initialPeriodOffset={0} onClose={jest.fn()} {...props} />);

describe('MovementDetail', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (useGoals as jest.Mock).mockReturnValue({ userGoals: mockUserGoals });
    setLogs(weekLogs);
    (usePro as jest.Mock).mockReturnValue({ isPro: true, activePlanId: 'pro_annual' });
    (useOptionalOverlay as jest.Mock).mockReturnValue(null);
  });

  it('prints the header and the hero', async () => {
    const screen = await renderPage();
    expect(screen.getByText('Movement')).toBeTruthy();
    expect(screen.getByText('Every step is part of your journey.')).toBeTruthy();
    expect(screen.getByText('YOUR MOVEMENT AT A GLANCE')).toBeTruthy();
    // Wed is today and still open, so the average is Mon and Tue: 7,800
    expect(screen.getByText('7,800')).toBeTruthy();
    expect(screen.getByText('Average daily steps')).toBeTruthy();
    expect(screen.getByText('3 days logged')).toBeTruthy();
    expect(screen.getByText('3% below daily goal')).toBeTruthy();
    expect(screen.getByText('Daily step goal')).toBeTruthy();
    expect(screen.getByText('8,000 steps')).toBeTruthy();
    expect(screen.getByText('Finding your rhythm.')).toBeTruthy();
  });

  it('prints the sections and their notes', async () => {
    const screen = await renderPage();
    expect(screen.getByText('Your daily rhythm')).toBeTruthy();
    expect(screen.getByText('See how your movement changes throughout the week.')).toBeTruthy();
    expect(screen.getByText('Daily steps')).toBeTruthy();
    expect(screen.getAllByText('Goal reached').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Below goal').length).toBeGreaterThan(0);
    expect(screen.getByText('8,000 goal')).toBeTruthy();
    expect(screen.getByText('Tap a day to explore its recorded steps')).toBeTruthy();
    expect(screen.getByText('Consistency over perfection')).toBeTruthy();
    expect(screen.getByText('GOAL DAYS')).toBeTruthy();
    expect(screen.getByLabelText('1 of 2 goal days')).toBeTruthy();
    expect(screen.getByText('50% of recorded days')).toBeTruthy();
    expect(screen.getByText('All the little steps')).toBeTruthy();
    expect(screen.getByText('Total steps')).toBeTruthy();
    expect(screen.getByText('26,840')).toBeTruthy();
    expect(screen.getByText('Every recorded step counts.')).toBeTruthy();
    expect(screen.getByText('Estimated distance')).toBeTruthy();
    expect(screen.getByText('Estimated step energy')).toBeTruthy();
    expect(screen.getByText(/estimates derived from your recorded steps/)).toBeTruthy();
    expect(screen.getByText('A closer look')).toBeTruthy();
    expect(screen.getByText('Most steps in a day')).toBeTruthy();
    expect(screen.getByText('Fewest steps in a day')).toBeTruthy();
    expect(screen.getByText('Days with step records')).toBeTruthy();
    expect(screen.getByText('Compared with last week')).toBeTruthy();
    expect(screen.getByText('No comparison data available')).toBeTruthy();
    expect(screen.getByText('Your movement reflection')).toBeTruthy();
    expect(screen.getByText('Keep moving at your own pace.')).toBeTruthy();
  });

  it('is steps only: no workouts', async () => {
    const screen = await renderPage();
    expect(screen.queryByText('Strength training')).toBeNull();
  });

  it('shows a day under the chart when its bar is tapped', async () => {
    const screen = await renderPage();
    await fireEvent.press(screen.getByTestId('movement-chart-bar-0'));
    expect(screen.getByText('Mon 16 Nov · 6,200 steps · Below daily goal')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('movement-chart-bar-1'));
    expect(screen.getByText('Tue 17 Nov · 9,400 steps · Goal reached')).toBeTruthy();
  });

  it('goes back', async () => {
    const onClose = jest.fn();
    const screen = await renderPage({ onClose });
    await fireEvent.press(screen.getByLabelText('Back'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('gates Month behind Pro for free users', async () => {
    (usePro as jest.Mock).mockReturnValue({ isPro: false, activePlanId: undefined });
    const screen = await renderPage();
    await act(async () => {
      fireEvent.press(screen.getByRole('tab', { name: /Month timeframe \(Nomzo Pro required\)/i }));
    });
    expect(screen.queryByText('November 2026')).toBeNull();
    expect(screen.getByTestId('detail-period-label').props.children).toBe('This week');
  });

  it('adapts to Month and Year', async () => {
    const screen = await renderPage();
    await act(async () => {
      fireEvent.press(screen.getByRole('tab', { name: 'Month timeframe' }));
    });
    expect(screen.getByTestId('detail-period-label').props.children).toBe('November 2026');
    expect(screen.getByText('See how your movement changes throughout the month.')).toBeTruthy();
    expect(screen.getByText('This month')).toBeTruthy();
    expect(screen.getByTestId('goal-days')).toBeTruthy();
    await act(async () => {
      fireEvent.press(screen.getByRole('tab', { name: 'Year timeframe' }));
    });
    expect(screen.getByTestId('detail-period-label').props.children).toBe('2026');
    expect(screen.getByLabelText(/goal months$/)).toBeTruthy();
    expect(screen.queryByTestId('goal-days')).toBeNull();
    expect(screen.getByText('Months with step records')).toBeTruthy();
  });

  it('opens the coach through the callback prop or the app launcher, and hides the button without', async () => {
    const onOpenCoach = jest.fn();
    const withProp = await renderPage({ onOpenCoach });
    await fireEvent.press(withProp.getByLabelText('Reflect with Nomzo'));
    expect(onOpenCoach).toHaveBeenCalledTimes(1);
    await withProp.unmount();

    const launch = jest.fn();
    const withLauncher = await render(
      <CoachLauncherProvider onOpenCoach={launch}>
        <MovementDetail initialPeriodOffset={0} onClose={jest.fn()} />
      </CoachLauncherProvider>
    );
    await fireEvent.press(withLauncher.getByLabelText('Reflect with Nomzo'));
    expect(launch).toHaveBeenCalledTimes(1);
    await withLauncher.unmount();

    const bare = await renderPage();
    expect(bare.queryByLabelText('Reflect with Nomzo')).toBeNull();
  });

  it('shows a calm empty page with an Add steps action on the current week only', async () => {
    const openModal = jest.fn();
    (useOptionalOverlay as jest.Mock).mockReturnValue({ openModal });
    setLogs({});
    const current = await renderPage();
    expect(current.getByText('Ready when you are.')).toBeTruthy();
    expect(current.queryByText('Your daily rhythm')).toBeNull();
    await fireEvent.press(current.getByLabelText('Add steps'));
    expect(openModal).toHaveBeenCalledWith({ type: 'stepTracker' });
    await current.unmount();

    const past = await renderPage({ initialPeriodOffset: -1 });
    expect(past.queryByLabelText('Add steps')).toBeNull();
  });
});
