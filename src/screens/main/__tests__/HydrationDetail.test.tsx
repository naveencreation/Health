import mockAsyncStorage from '@react-native-async-storage/async-storage/jest/async-storage-mock';
jest.mock('@react-native-async-storage/async-storage', () => mockAsyncStorage);

import React from 'react';
import { render, fireEvent, act } from '@testing-library/react-native';

import { HydrationDetail } from '../HydrationDetail';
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

const entry = (id: string, amountMl: number, beverageType: string) => ({
  id,
  amountMl,
  beverageType,
  loggedAt: '2026-11-16T09:00:00.000Z',
});

const weekLogs = {
  '2026-11-16': {
    date: '2026-11-16',
    meals: [],
    activities: [],
    waterMl: 2000,
    waterEntries: [entry('a', 2000, 'water')],
  },
  '2026-11-17': {
    date: '2026-11-17',
    meals: [],
    activities: [],
    waterMl: 1500,
    waterEntries: [entry('b', 1000, 'water'), entry('c', 500, 'coffee')],
  },
};

const setLogs = (logs: Record<string, unknown>) =>
  (useDailyLog as jest.Mock).mockReturnValue({ todayStr: TODAY, dailyLogs: logs });

const renderPage = (props: Partial<React.ComponentProps<typeof HydrationDetail>> = {}) =>
  render(<HydrationDetail initialPeriodOffset={0} onClose={jest.fn()} {...props} />);

describe('HydrationDetail', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (useGoals as jest.Mock).mockReturnValue({ userGoals: mockUserGoals });
    setLogs(weekLogs);
    (usePro as jest.Mock).mockReturnValue({ isPro: true, activePlanId: 'pro_annual' });
    (useOptionalOverlay as jest.Mock).mockReturnValue(null);
  });

  it('prints the header, the hero and its wording', async () => {
    const screen = await renderPage();
    expect(screen.getByText('Hydration')).toBeTruthy();
    expect(screen.getByText('Make space for a refreshing habit.')).toBeTruthy();
    expect(screen.getByTestId('detail-period-label').props.children).toBe('This week');
    expect(screen.getByText('YOUR HYDRATION AT A GLANCE')).toBeTruthy();
    expect(screen.getByText('Daily logged average')).toBeTruthy();
    expect(screen.getByText('Daily hydration goal')).toBeTruthy();
    expect(screen.getByText('2.5 L')).toBeTruthy();
    expect(screen.getByText('Recorded average vs goal')).toBeTruthy();
    expect(screen.queryByText('Limited data')).toBeNull();
    expect(screen.getByText('Building a good habit.')).toBeTruthy();
    expect(screen.getByText('Logging coverage')).toBeTruthy();
    expect(screen.getByText('2 of 3 days')).toBeTruthy();
  });

  it('prints the rhythm, drink mix and closer look sections', async () => {
    const screen = await renderPage();
    expect(screen.getByText('Your hydration rhythm')).toBeTruthy();
    expect(screen.getByText('Daily recorded intake')).toBeTruthy();
    expect(screen.getByText('Litres')).toBeTruthy();
    expect(screen.getByText('Tap a day to explore its recorded value')).toBeTruthy();
    expect(screen.getByText(/Unlogged days are not counted as zero/)).toBeTruthy();
    expect(screen.getByText("What's in your glass")).toBeTruthy();
    expect(screen.getByText('Drink breakdown')).toBeTruthy();
    expect(screen.getByText('PLAIN WATER')).toBeTruthy();
    expect(screen.getByText('Plain water')).toBeTruthy();
    expect(screen.getAllByText('Other drinks')).toHaveLength(2);
    expect(screen.getByText('Mostly coffee')).toBeTruthy();
    expect(screen.getByText('A closer look')).toBeTruthy();
    expect(screen.getByText('Highest recorded day')).toBeTruthy();
    expect(screen.getByText('Lowest recorded day')).toBeTruthy();
    expect(screen.getByText('Recorded days at goal')).toBeTruthy();
    expect(screen.getByText('Compared with last week')).toBeTruthy();
    expect(screen.getByText('More complete logs needed')).toBeTruthy();
    expect(screen.getByText('Progress, not perfection.')).toBeTruthy();
  });

  it('flags limited data when fewer than half the days have records', async () => {
    setLogs({ '2026-11-16': weekLogs['2026-11-16'] });
    const screen = await renderPage();
    expect(screen.getByText('Limited data')).toBeTruthy();
    expect(screen.getByText('A little more consistency.')).toBeTruthy();
    expect(
      screen.getByText(
        'One day has a drink record. Regular logging will help reveal your hydration patterns.'
      )
    ).toBeTruthy();
    expect(screen.getByText('1 of 3 days')).toBeTruthy();
  });

  it('shows a day under the chart when its bar is tapped', async () => {
    const screen = await renderPage();
    await fireEvent.press(screen.getByTestId('hydration-chart-bar-0'));
    expect(screen.getByText('Mon 16 Nov · 2 L')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('hydration-chart-bar-2'));
    expect(screen.getByText('Wed 18 Nov · No entries')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('hydration-chart-bar-1'));
    expect(screen.getByText(/^Tue 17 Nov · 1\.\d L \(water 1, other 0\.\d\)$/)).toBeTruthy();
  });

  it('cannot tap a day that has not started', async () => {
    const screen = await renderPage();
    expect(screen.queryByTestId('hydration-chart-bar-3')).toBeNull();
  });

  it('goes back', async () => {
    const onClose = jest.fn();
    const screen = await renderPage({ onClose });
    await fireEvent.press(screen.getByLabelText('Back'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('starts on the given week, steps back and returns with the calendar button', async () => {
    const screen = await renderPage({ initialPeriodOffset: -1 });
    expect(screen.getByTestId('detail-period-label').props.children).toBe('Last week');
    expect(screen.getByLabelText('Next week').props.accessibilityState.disabled).toBe(false);
    await fireEvent.press(screen.getByLabelText('Previous week'));
    expect(screen.getByTestId('detail-period-label').props.children).toBe('2 – 8 November 2026');
    await fireEvent.press(screen.getByLabelText('Go to this week'));
    expect(screen.getByTestId('detail-period-label').props.children).toBe('This week');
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

  it('switches to Month for Pro users', async () => {
    const screen = await renderPage();
    await act(async () => {
      fireEvent.press(screen.getByRole('tab', { name: 'Month timeframe' }));
    });
    expect(screen.getByTestId('detail-period-label').props.children).toBe('November 2026');
    expect(screen.getByText('Tap a day to explore its recorded value')).toBeTruthy();
    expect(screen.getByText('This month')).toBeTruthy();
  });

  it('opens the coach through the callback prop', async () => {
    const onOpenCoach = jest.fn();
    const screen = await renderPage({ onOpenCoach });
    expect(screen.getByText('Your hydration reflection')).toBeTruthy();
    expect(screen.getByText('Build a habit, one sip at a time.')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Reflect with Nomzo'));
    expect(onOpenCoach).toHaveBeenCalledTimes(1);
  });

  it('opens the coach through the app launcher', async () => {
    const launch = jest.fn();
    const screen = await render(
      <CoachLauncherProvider onOpenCoach={launch}>
        <HydrationDetail initialPeriodOffset={0} onClose={jest.fn()} />
      </CoachLauncherProvider>
    );
    await fireEvent.press(screen.getByLabelText('Reflect with Nomzo'));
    expect(launch).toHaveBeenCalledTimes(1);
  });

  it('hides the coach button when nothing can open the coach', async () => {
    const screen = await renderPage();
    expect(screen.getByText('A moment with Nomzo')).toBeTruthy();
    expect(screen.queryByLabelText('Reflect with Nomzo')).toBeNull();
  });

  it('shows a calm empty page with a log action on the current week', async () => {
    const openModal = jest.fn();
    (useOptionalOverlay as jest.Mock).mockReturnValue({ openModal });
    setLogs({});
    const screen = await renderPage();
    expect(screen.getByText('Nothing recorded yet.')).toBeTruthy();
    expect(screen.queryByText('Your hydration rhythm')).toBeNull();
    await fireEvent.press(screen.getByLabelText('Log water'));
    expect(openModal).toHaveBeenCalledWith({ type: 'waterTracker' });
  });

  it('offers no log action on an empty past week', async () => {
    (useOptionalOverlay as jest.Mock).mockReturnValue({ openModal: jest.fn() });
    setLogs({});
    const screen = await renderPage({ initialPeriodOffset: -1 });
    expect(screen.queryByLabelText('Log water')).toBeNull();
  });
});
