import mockAsyncStorage from '@react-native-async-storage/async-storage/jest/async-storage-mock';
jest.mock('@react-native-async-storage/async-storage', () => mockAsyncStorage);

import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';

import { NutritionDetail } from '../NutritionDetail';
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

const dayLog = (date: string, calories: number, protein: number, carbs: number, fat: number) => ({
  date,
  meals: [{ id: `m-${date}`, name: 'Meal', calories, protein, carbs, fat }],
  activities: [],
  waterMl: 0,
});

const weekLogs = {
  '2026-11-16': dayLog('2026-11-16', 550, 30, 60, 15),
  '2026-11-17': dayLog('2026-11-17', 2000, 90, 230, 65),
};

const setLogs = (logs: Record<string, unknown>) =>
  (useDailyLog as jest.Mock).mockReturnValue({ todayStr: TODAY, dailyLogs: logs });

const renderPage = (props: Partial<React.ComponentProps<typeof NutritionDetail>> = {}) =>
  render(<NutritionDetail initialPeriodOffset={0} onClose={jest.fn()} {...props} />);

describe('NutritionDetail', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (useGoals as jest.Mock).mockReturnValue({ userGoals: mockUserGoals });
    setLogs(weekLogs);
    (usePro as jest.Mock).mockReturnValue({ isPro: true, activePlanId: 'pro_annual' });
    (useOptionalOverlay as jest.Mock).mockReturnValue(null);
  });

  it('prints the hero average, goal and coverage', async () => {
    const screen = await renderPage();
    expect(screen.getByText('Nutrition')).toBeTruthy();
    expect(screen.getByText('YOUR NUTRITION AT A GLANCE')).toBeTruthy();
    expect(screen.getByText('Daily logged average')).toBeTruthy();
    expect(screen.getByText('1,275')).toBeTruthy();
    expect(screen.getByText('Daily calorie goal')).toBeTruthy();
    expect(screen.getByText('2,000 kcal')).toBeTruthy();
    expect(screen.getByText('Logging coverage')).toBeTruthy();
    expect(screen.getByText('2 of 3 days')).toBeTruthy();
    expect(screen.getByText('Target range · 1,800–2,200 kcal')).toBeTruthy();
    expect(screen.getByText('Progress, not perfection.')).toBeTruthy();
  });

  it('flags limited data and reports the macros', async () => {
    setLogs({ '2026-11-16': weekLogs['2026-11-16'] });
    const screen = await renderPage();
    expect(screen.getByText('Limited data')).toBeTruthy();
    expect(screen.getByText('Every entry adds clarity.')).toBeTruthy();
    expect(screen.getByText('Macronutrient balance')).toBeTruthy();
    expect(screen.getByText('Energy share')).toBeTruthy();
    expect(screen.getByText(/Protein \d+%/)).toBeTruthy();
    expect(screen.getByText('Compared with last week')).toBeTruthy();
    expect(screen.getByText('More complete logs needed')).toBeTruthy();
  });

  it('shows a day under the chart when its bar is tapped', async () => {
    const screen = await renderPage();
    await fireEvent.press(screen.getByTestId('nutrition-chart-bar-0'));
    expect(screen.getByText('Mon 16 Nov · 550 kcal recorded')).toBeTruthy();
  });

  it('shows "No entries" for a day without food records', async () => {
    const screen = await renderPage();
    await fireEvent.press(screen.getByTestId('nutrition-chart-bar-2'));
    expect(screen.getByText('Wed 18 Nov · No entries')).toBeTruthy();
  });

  it('cannot tap a day that has not started', async () => {
    const screen = await renderPage();
    expect(screen.queryByTestId('nutrition-chart-bar-3')).toBeNull();
  });

  it('hides the goal parts when there is no calorie goal', async () => {
    (useGoals as jest.Mock).mockReturnValue({
      userGoals: { ...mockUserGoals, dailyCalorieBudget: 0 },
    });
    const screen = await renderPage();
    expect(screen.queryByText('Daily calorie goal')).toBeNull();
    expect(screen.queryByText(/Target range/)).toBeNull();
    expect(screen.queryByText('Recorded days in goal zone')).toBeNull();
    expect(screen.queryAllByText('Goal zone')).toHaveLength(0);
    expect(screen.getByText('Compared with last week')).toBeTruthy();
  });

  it('shows the goal-zone row and legend with a goal', async () => {
    const screen = await renderPage();
    expect(screen.getByText('Recorded days in goal zone')).toBeTruthy();
    expect(screen.getByText('1/2')).toBeTruthy();
    expect(screen.getAllByText('Goal zone').length).toBeGreaterThan(0);
  });

  it('opens on the month when asked to', async () => {
    const screen = await renderPage({ initialTimeframe: 'monthly' });
    expect(screen.getByTestId('detail-period-label').props.children).toBe('November 2026');
    expect(screen.getByText('Tap a day to explore its recorded value')).toBeTruthy();
  });

  it('hides the macro balance and offers a log action when nothing is recorded', async () => {
    const openModal = jest.fn();
    (useOptionalOverlay as jest.Mock).mockReturnValue({ openModal });
    setLogs({});
    const screen = await renderPage();
    expect(screen.getByText('Nothing recorded yet.')).toBeTruthy();
    expect(screen.queryByText('Macronutrient balance')).toBeNull();
    await fireEvent.press(screen.getByLabelText('Log a meal'));
    expect(openModal).toHaveBeenCalledWith({ type: 'foodLog' });
  });

  it('opens the coach through the callback and the launcher, and hides the button without one', async () => {
    const onOpenCoach = jest.fn();
    let screen = await renderPage({ onOpenCoach });
    expect(screen.getByText('Your nutrition reflection')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Reflect with Nomzo'));
    expect(onOpenCoach).toHaveBeenCalledTimes(1);

    const launch = jest.fn();
    screen = await render(
      <CoachLauncherProvider onOpenCoach={launch}>
        <NutritionDetail initialPeriodOffset={0} onClose={jest.fn()} />
      </CoachLauncherProvider>
    );
    await fireEvent.press(screen.getAllByLabelText('Reflect with Nomzo')[0]);
    expect(launch).toHaveBeenCalledTimes(1);

    screen = await renderPage();
    expect(screen.queryByLabelText('Reflect with Nomzo')).toBeNull();
  });

  it('goes back', async () => {
    const onClose = jest.fn();
    const screen = await renderPage({ onClose });
    await fireEvent.press(screen.getByLabelText('Back'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
