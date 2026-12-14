import mockAsyncStorage from '@react-native-async-storage/async-storage/jest/async-storage-mock';
jest.mock('@react-native-async-storage/async-storage', () => mockAsyncStorage);

import React from 'react';
import { render, fireEvent, act } from '@testing-library/react-native';

import { BodyDetail } from '../BodyDetail';
import { useDailyLog, useGoals } from '@/context';
import { usePro } from '@/features/subscription/hooks/usePro';
import { useOptionalOverlay } from '@/navigation/OverlayContext';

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
  currentWeightKg: 87,
  targetWeightKg: 90,
  startWeightKg: 95,
  heightCm: 182,
  weightUnit: 'kg',
};

const log = (date: string, kg: number, loggedAt?: string) => ({
  date,
  meals: [],
  activities: [],
  waterMl: 0,
  steps: 0,
  weightEntries: [{ id: date, weightKg: kg, ...(loggedAt ? { loggedAt } : {}) }],
});

const twoWeighIns = {
  '2026-11-16': log('2026-11-16', 81),
  '2026-11-17': log('2026-11-17', 87, new Date('2026-11-17T23:39:00').toISOString()),
};

const setLogs = (logs: Record<string, unknown>) =>
  (useDailyLog as jest.Mock).mockReturnValue({ todayStr: TODAY, dailyLogs: logs });

const renderPage = (props: Partial<React.ComponentProps<typeof BodyDetail>> = {}) =>
  render(<BodyDetail initialPeriodOffset={0} onClose={jest.fn()} {...props} />);

describe('BodyDetail', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (useGoals as jest.Mock).mockReturnValue({ userGoals: mockUserGoals });
    setLogs(twoWeighIns);
    (usePro as jest.Mock).mockReturnValue({ isPro: true, activePlanId: 'pro_annual' });
    (useOptionalOverlay as jest.Mock).mockReturnValue(null);
  });

  it('prints the header, the latest reading and the count', async () => {
    const screen = await renderPage();
    expect(screen.getByText('Body & weight')).toBeTruthy();
    expect(screen.getByText('Your journey, at your own pace.')).toBeTruthy();
    expect(screen.getByText('YOUR BODY AT A GLANCE')).toBeTruthy();
    expect(screen.getByText('2 weigh-ins')).toBeTruthy();
    expect(screen.getAllByText('87.0').length).toBeGreaterThan(0);
    expect(screen.getByTestId('body-hero-date')).toBeTruthy();
    expect(screen.getByText('Latest recorded weight')).toBeTruthy();
    expect(screen.getByText('17 Nov · 11:39 PM')).toBeTruthy();
    expect(screen.getByText('Since previous weigh-in')).toBeTruthy();
    expect(screen.getAllByText('+6.0 kg').length).toBeGreaterThan(0);
    expect(screen.getByText('Look at the bigger picture.')).toBeTruthy();
  });

  it('prints the trend, journey, closer look, BMI and journal sections', async () => {
    const screen = await renderPage();
    expect(screen.getByText('Your weight trend')).toBeTruthy();
    expect(screen.getByText('Selected week')).toBeTruthy();
    expect(screen.getByText(/Only two records in this week/)).toBeTruthy();
    expect(screen.getByText('Your longer journey')).toBeTruthy();
    expect(screen.getByText('Goal passed')).toBeTruthy();
    expect(screen.getByText('Latest is 3.0 kg below your goal')).toBeTruthy();
    expect(screen.getByText('A closer look')).toBeTruthy();
    expect(screen.getByText('Lowest recorded weight')).toBeTruthy();
    expect(screen.getByText('Understanding your BMI')).toBeTruthy();
    expect(screen.getByText('26.3')).toBeTruthy();
    expect(screen.getByText('Overweight range')).toBeTruthy();
    expect(screen.getByText('182 cm')).toBeTruthy();
    expect(screen.getByText('Your weigh-in journal')).toBeTruthy();
    expect(screen.getByText('Tuesday, 17 November')).toBeTruthy();
    expect(screen.getByText('Time unavailable')).toBeTruthy();
    expect(screen.getByText('Progress, not perfection.')).toBeTruthy();
  });

  it('shows a point under the chart when it is tapped', async () => {
    const screen = await renderPage();
    expect(screen.getByText('Tap a point to see your recorded weight')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('body-chart-point-0'));
    expect(screen.getByText('16 Nov · 81.0 kg')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('body-chart-point-1'));
    expect(screen.getByText('17 Nov · 87.0 kg · 11:39 PM')).toBeTruthy();
    // Tapping the selected point again clears it
    await fireEvent.press(screen.getByTestId('body-chart-point-1'));
    expect(screen.getByText('Tap a point to see your recorded weight')).toBeTruthy();
  });

  it('shows the empty message and opens the weigh-in tracker when nothing was recorded', async () => {
    const openModal = jest.fn();
    (useOptionalOverlay as jest.Mock).mockReturnValue({ openModal });
    setLogs({});
    const screen = await renderPage();
    expect(screen.getByText('No weigh-ins yet.')).toBeTruthy();
    expect(screen.getByText(/No weigh-ins were recorded this week/)).toBeTruthy();
    expect(screen.queryByText('Your longer journey')).toBeNull();
    expect(screen.queryByText('Understanding your BMI')).toBeNull();
    await fireEvent.press(screen.getByLabelText('Log a weigh-in'));
    expect(openModal).toHaveBeenCalledWith({ type: 'weightTracker' });
  });

  it('hides every overlay button without an overlay', async () => {
    const screen = await renderPage();
    expect(screen.queryByLabelText('Log a new weigh-in')).toBeNull();
    expect(screen.queryByLabelText('Review goal')).toBeNull();
    expect(screen.queryByLabelText('Explore BMI')).toBeNull();
  });

  it('opens the tracker, goals and BMI overlays from their buttons', async () => {
    const openModal = jest.fn();
    (useOptionalOverlay as jest.Mock).mockReturnValue({ openModal });
    const screen = await renderPage();
    await fireEvent.press(screen.getByLabelText('Log a new weigh-in'));
    expect(openModal).toHaveBeenLastCalledWith({ type: 'weightTracker' });
    await fireEvent.press(screen.getByLabelText('Review goal'));
    expect(openModal).toHaveBeenLastCalledWith({ type: 'goals' });
    await fireEvent.press(screen.getByLabelText('Explore BMI'));
    expect(openModal).toHaveBeenLastCalledWith({ type: 'bmi' });
  });

  it('hides the BMI value without a height and offers to add one', async () => {
    const openModal = jest.fn();
    (useOptionalOverlay as jest.Mock).mockReturnValue({ openModal });
    (useGoals as jest.Mock).mockReturnValue({
      userGoals: { ...mockUserGoals, heightCm: undefined },
    });
    const screen = await renderPage();
    expect(screen.getByText('Understanding your BMI')).toBeTruthy();
    expect(screen.queryByText('26.3')).toBeNull();
    expect(screen.queryByText('Overweight range')).toBeNull();
    expect(screen.getByText('Add your height to see your BMI.')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Add your height'));
    expect(openModal).toHaveBeenCalledWith({ type: 'bmi' });
  });

  it('shows pounds for a pounds user', async () => {
    (useGoals as jest.Mock).mockReturnValue({ userGoals: { ...mockUserGoals, weightUnit: 'lbs' } });
    const screen = await renderPage();
    expect(screen.getAllByText('191.8').length).toBeGreaterThan(0);
    expect(screen.getAllByText('lbs').length).toBeGreaterThan(0);
  });

  it('opens on the given timeframe', async () => {
    const screen = await renderPage({ initialTimeframe: 'monthly' });
    expect(screen.getByTestId('detail-period-label').props.children).toBe('November 2026');
    expect(screen.getByText('Selected month')).toBeTruthy();
  });

  it('does not leak a later reading into a past week', async () => {
    const screen = await renderPage({ initialPeriodOffset: -1 });
    expect(screen.getByText('No weigh-ins yet.')).toBeTruthy();
    expect(screen.queryByText('87.0')).toBeNull();
    expect(screen.queryByText('Your weigh-in journal')).toBeNull();
  });

  it('goes back and gates Month for free users', async () => {
    const onClose = jest.fn();
    (usePro as jest.Mock).mockReturnValue({ isPro: false, activePlanId: undefined });
    const screen = await renderPage({ onClose });
    await fireEvent.press(screen.getByLabelText('Back'));
    expect(onClose).toHaveBeenCalledTimes(1);
    await act(async () => {
      fireEvent.press(screen.getByRole('tab', { name: /Month timeframe \(Nomzo Pro required\)/i }));
    });
    expect(screen.getByTestId('detail-period-label').props.children).toBe('This week');
  });

  it('opens the coach through the callback and hides the card button without one', async () => {
    const onOpenCoach = jest.fn();
    const screen = await renderPage({ onOpenCoach });
    expect(screen.getByText('Your body reflection')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Reflect with Nomzo'));
    expect(onOpenCoach).toHaveBeenCalledTimes(1);
    screen.unmount();
    const bare = await renderPage();
    expect(bare.queryByLabelText('Reflect with Nomzo')).toBeNull();
  });
});
