import mockAsyncStorage from '@react-native-async-storage/async-storage/jest/async-storage-mock';
jest.mock('@react-native-async-storage/async-storage', () => mockAsyncStorage);

import React from 'react';
import { render, fireEvent, act, within } from '@testing-library/react-native';

import { AnalyticsScreen } from '../AnalyticsScreen';
import { useDailyLog, useGoals } from '@/context';
import { usePro } from '@/features/subscription/hooks/usePro';
import { useOptionalTraining } from '@/features/training/hooks/useTraining';
import { toDateString } from '@/utils/dateUtils';
import { useIsOffline } from '@/hooks/useIsOffline';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 40, bottom: 20, left: 0, right: 0 }),
  SafeAreaProvider: ({ children }: any) => children,
  SafeAreaView: ({ children }: any) => children,
}));

jest.mock('@expo/vector-icons', () => ({
  Ionicons: 'Ionicons',
}));

jest.mock('@/utils/haptics', () => ({
  haptics: {
    selection: jest.fn().mockResolvedValue(undefined),
    impactMedium: jest.fn().mockResolvedValue(undefined),
    impactLight: jest.fn().mockResolvedValue(undefined),
    impactHeavy: jest.fn().mockResolvedValue(undefined),
    success: jest.fn().mockResolvedValue(undefined),
    warning: jest.fn().mockResolvedValue(undefined),
    error: jest.fn().mockResolvedValue(undefined),
  },
}));

jest.mock('@/context', () => ({
  useDailyLog: jest.fn(),
  useGoals: jest.fn(),
}));

jest.mock('@/features/subscription/hooks/usePro', () => ({
  usePro: jest.fn(),
}));

jest.mock('@/features/training/hooks/useTraining', () => ({
  useOptionalTraining: jest.fn(),
}));

jest.mock('@/hooks/useIsOffline', () => ({ useIsOffline: jest.fn() }));

// The Hydration card renders for real unless a test asks it to throw
const mockHydrationFails = { current: false };
jest.mock('@/features/insights/components/HydrationCard', () => {
  const actual = jest.requireActual('@/features/insights/components/HydrationCard');
  return {
    HydrationCard: (props: any) => {
      if (mockHydrationFails.current) throw new Error('boom');
      return actual.HydrationCard(props);
    },
  };
});

import { useOptionalOverlay } from '@/navigation/OverlayContext';

jest.mock('@/navigation/OverlayContext', () => ({
  ...jest.requireActual('@/navigation/OverlayContext'),
  useOptionalOverlay: jest.fn().mockReturnValue(null),
  useBackHandler: jest.fn(),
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

const weekLogs = {
  '2026-11-16': {
    meals: [{ name: 'Dal', calories: 1900, protein: 60, carbs: 200, fat: 50 }],
    steps: 6200,
    waterMl: 2500,
    weightKg: 72.8,
  },
  '2026-11-17': {
    meals: [{ name: 'Rice', calories: 2100, protein: 70, carbs: 260, fat: 60 }],
    steps: 9400,
    waterMl: 2600,
  },
  '2026-11-18': {
    meals: [{ name: 'Roti', calories: 1800, protein: 50, carbs: 200, fat: 40 }],
    steps: 11240,
    waterMl: 2750,
    weightKg: 72.2,
  },
};

const session = {
  id: 's1',
  date: '2026-11-17',
  name: 'Upper',
  startedAt: '2026-11-17T10:00:00.000Z',
  exercises: [],
  updatedAt: '2026-11-17T10:45:00.000Z',
};

/** A log with a meal, water and steps for every day from `start` to `end` (inclusive). */
const fillDays = (start: string, end: string, steps = 6000) => {
  const out: Record<string, any> = {};
  for (let d = new Date(start + 'T00:00:00'); toDateString(d) <= end; d.setDate(d.getDate() + 1)) {
    const key = toDateString(d);
    out[key] = {
      date: key,
      meals: [{ name: 'Dal', calories: 1900, protein: 60, carbs: 200, fat: 50 }],
      waterMl: 2500,
      steps,
      activities: [],
    };
  }
  return out;
};

describe('AnalyticsScreen (Insights overview)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (useGoals as jest.Mock).mockReturnValue({ userGoals: mockUserGoals });
    (useDailyLog as jest.Mock).mockReturnValue({ todayStr: TODAY, dailyLogs: weekLogs });
    (usePro as jest.Mock).mockReturnValue({
      isPro: false,
      activePlanId: undefined,
      purchasePlan: jest.fn().mockResolvedValue({ success: true }),
      restorePurchases: jest.fn().mockResolvedValue({ restored: false }),
    });
    (useOptionalTraining as jest.Mock).mockReturnValue(null);
    (useIsOffline as jest.Mock).mockReturnValue(false);
    mockHydrationFails.current = false;
  });

  it('renders the header, tabs, period label and the reflection hero', async () => {
    const screen = await render(<AnalyticsScreen />);
    expect(screen.getByText('Insights')).toBeTruthy();
    expect(screen.getByText('A little better, every day.')).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Week timeframe' })).toBeTruthy();
    expect(screen.getByTestId('insights-period-label')).toHaveTextContent('This week');
    const hero = screen.getByTestId('insights-hero');
    expect(within(hero).getByText('Your weekly reflection')).toBeTruthy();
    // Steps hit 1 of 2 finished days, water 2 of 2, calories 2 of 2: water wins the tie-break
    expect(within(hero).getByText('A strong, steady week.')).toBeTruthy();
    expect(within(hero).getByText(/^Hydration is your strongest recorded habit/)).toBeTruthy();
  });

  it('shows the cards with values from the logs', async () => {
    const screen = await render(<AnalyticsScreen />);
    const nutrition = screen.getByTestId('insights-card-nutrition');
    // Averages leave today (still open) out: calories 1900, 2100; steps 6200, 9400
    expect(within(nutrition).getByText(/2,000/)).toBeTruthy();
    expect(within(nutrition).getByText('3 of 7 days logged')).toBeTruthy();
    const hydration = screen.getByTestId('insights-card-hydration');
    expect(within(hydration).getByText(/2\.6|2\.5/)).toBeTruthy();
    expect(within(hydration).getByText('3 of 7 days logged')).toBeTruthy();
    const movement = screen.getByTestId('insights-card-movement');
    expect(within(movement).getByText(/7,800/)).toBeTruthy();
    expect(within(movement).getByText('3% below your goal')).toBeTruthy();
    expect(within(movement).getByText('8,000 steps')).toBeTruthy();
    const body = screen.getByTestId('insights-card-body');
    expect(within(body).getByText(/72\.2/)).toBeTruthy();
    expect(within(body).getByText('Last recorded · 18 Nov')).toBeTruthy();
    expect(screen.queryByTestId('insights-card-training')).toBeNull();
    expect(screen.queryByTestId('insights-card-coach')).toBeNull();
  });

  it('highlights a tapped bar and shows its value', async () => {
    const screen = await render(<AnalyticsScreen />);
    expect(screen.getByTestId('insights-bar-value')).toHaveTextContent('');
    await fireEvent.press(screen.getByTestId('insights-bar-1'));
    expect(screen.getByTestId('insights-bar-value')).toHaveTextContent('Tue · 2,100 kcal');
  });

  it.each([
    ['nutrition', 'Nutrition'],
    ['hydration', 'Hydration'],
    ['movement', 'Movement'],
    // without an overlay host the training card falls back to the Movement page
    ['training', 'Movement'],
    ['body', 'Body & weight'],
  ])('opens the detail page from the %s card', async (id, title) => {
    (useOptionalTraining as jest.Mock).mockReturnValue({
      settings: { weeklyWorkoutGoal: 5, muscleSetTarget: 10 },
      customExercises: [],
      sessions: [session],
    });
    const screen = await render(<AnalyticsScreen />);
    await fireEvent.press(screen.getByTestId(`insights-card-${id}`));
    expect(screen.getByLabelText('Back')).toBeTruthy();
    expect(screen.getAllByText(title).length).toBeGreaterThan(0);
  });

  it('opens the training progress screen from the training card', async () => {
    const openModal = jest.fn();
    (useOptionalOverlay as jest.Mock).mockReturnValueOnce({ openModal }).mockReturnValue({ openModal });
    (useOptionalTraining as jest.Mock).mockReturnValue({
      settings: { weeklyWorkoutGoal: 5, muscleSetTarget: 10 },
      customExercises: [],
      sessions: [session],
    });
    const screen = await render(<AnalyticsScreen />);
    await fireEvent.press(screen.getByTestId('insights-card-training'));
    expect(openModal).toHaveBeenCalledWith({ type: 'trainingHub', initialScreen: 'progress' });
    (useOptionalOverlay as jest.Mock).mockReturnValue(null);
  });

  it('shows training progress against the weekly target', async () => {
    (useOptionalTraining as jest.Mock).mockReturnValue({
      settings: { weeklyWorkoutGoal: 5, muscleSetTarget: 10 },
      customExercises: [],
      sessions: [session],
    });
    const screen = await render(<AnalyticsScreen />);
    const card = screen.getByTestId('insights-card-training');
    expect(within(card).getByText(/\/ 5/)).toBeTruthy();
    expect(within(card).getByText('Weekly workouts')).toBeTruthy();
    expect(within(card).getByText('One session completed this week.')).toBeTruthy();
  });

  it('moves between weeks, words the period and resets with the calendar button', async () => {
    (useDailyLog as jest.Mock).mockReturnValue({
      todayStr: TODAY,
      dailyLogs: { ...fillDays('2026-11-02', '2026-11-15'), ...weekLogs },
    });
    const screen = await render(<AnalyticsScreen />);
    expect(screen.getByLabelText('Next week').props.accessibilityState?.disabled).toBe(true);
    await fireEvent.press(screen.getByLabelText('Previous week'));
    expect(screen.getByTestId('insights-period-label')).toHaveTextContent('Last week');
    await fireEvent.press(screen.getByLabelText('Previous week'));
    expect(screen.getByTestId('insights-period-label')).toHaveTextContent('2–8 Nov');
    await fireEvent.press(screen.getByLabelText('Go to this week'));
    expect(screen.getByTestId('insights-period-label')).toHaveTextContent('This week');
  });

  it('gates Month behind Pro', async () => {
    const screen = await render(<AnalyticsScreen />);
    await act(async () => {
      fireEvent.press(screen.getByRole('tab', { name: /Month timeframe \(Nomzo Pro required\)/i }));
    });
    expect(await screen.findByText("You're on the free plan")).toBeTruthy();
  });

  it('lets a Pro user switch to Month', async () => {
    (usePro as jest.Mock).mockReturnValue({ isPro: true, activePlanId: 'pro_annual' });
    const pro = await render(<AnalyticsScreen />);
    await act(async () => {
      fireEvent.press(pro.getByRole('tab', { name: 'Month timeframe' }));
    });
    expect(pro.getByTestId('insights-period-label')).toHaveTextContent('November 2026');
    expect(
      within(pro.getByTestId('insights-hero')).getByText('Your monthly reflection')
    ).toBeTruthy();
  });

  it('shows the coach card only with a handler and calls it', async () => {
    const onOpenCoach = jest.fn();
    const screen = await render(<AnalyticsScreen onOpenCoach={onOpenCoach} />);
    const card = screen.getByTestId('insights-card-coach');
    expect(within(card).getByText('A moment with Nomzo')).toBeTruthy();
    expect(within(card).getByText("Let's make next week a little better.")).toBeTruthy();
    await fireEvent.press(screen.getByTestId('insights-coach-action'));
    expect(onOpenCoach).toHaveBeenCalled();
  });

  it('shows the journey with start, goal and latest', async () => {
    (useDailyLog as jest.Mock).mockReturnValue({
      todayStr: TODAY,
      dailyLogs: {
        '2026-10-01': { date: '2026-10-01', meals: [], activities: [], weightKg: 80 },
        '2026-11-17': { date: '2026-11-17', meals: [], activities: [], weightKg: 78 },
      },
    });
    const screen = await render(<AnalyticsScreen />);
    const body = screen.getByTestId('insights-card-body');
    expect(within(body).getByText('−2.0 kg')).toBeTruthy();
    expect(within(body).getByText('Since starting')).toBeTruthy();
    expect(within(body).getByText('Last recorded · 17 Nov')).toBeTruthy();
    expect(within(body).getByText('A new weigh-in will refresh your journey.')).toBeTruthy();
  });
});

describe('AnalyticsScreen Month and Year views', () => {
  const trainingMock = {
    settings: { weeklyWorkoutGoal: 4, muscleSetTarget: 10 },
    customExercises: [],
    sessions: [{ ...session, prCount: 2 }],
  };

  const openTab = async (screen: any, name: 'Month' | 'Year') => {
    await act(async () => {
      fireEvent.press(screen.getByRole('tab', { name: `${name} timeframe` }));
    });
  };

  beforeEach(() => {
    jest.clearAllMocks();
    (useGoals as jest.Mock).mockReturnValue({ userGoals: mockUserGoals });
    (useDailyLog as jest.Mock).mockReturnValue({ todayStr: TODAY, dailyLogs: weekLogs });
    (usePro as jest.Mock).mockReturnValue({ isPro: true, activePlanId: 'pro_annual' });
    (useOptionalTraining as jest.Mock).mockReturnValue(trainingMock);
  });

  describe('Month', () => {
    it('shows the month name, the monthly hero and the monthly coach copy', async () => {
      (useDailyLog as jest.Mock).mockReturnValue({
        todayStr: TODAY,
        dailyLogs: fillDays('2026-11-01', '2026-11-17'),
      });
      const screen = await render(<AnalyticsScreen onOpenCoach={jest.fn()} />);
      await openTab(screen, 'Month');
      expect(screen.getByTestId('insights-period-label')).toHaveTextContent('November 2026');
      const hero = screen.getByTestId('insights-hero');
      expect(within(hero).getByText('Your monthly reflection')).toBeTruthy();
      expect(within(hero).getByText('Good things grow with time.')).toBeTruthy();
      expect(
        within(hero).getByText(
          /^Hydration has been your most consistent recorded habit this month\./
        )
      ).toBeTruthy();
      const coach = screen.getByTestId('insights-card-coach');
      expect(within(coach).getByText('Your monthly reflection')).toBeTruthy();
      expect(within(coach).getByText('A new month. A fresh chapter.')).toBeTruthy();
      expect(
        within(coach).getByText(
          'Understand your patterns and discover what to focus on next month.'
        )
      ).toBeTruthy();
    });

    it('renders the consistency calendar with habit counts per day', async () => {
      const screen = await render(<AnalyticsScreen />);
      await openTab(screen, 'Month');
      expect(screen.getByText('Your consistency')).toBeTruthy();
      expect(screen.getByText('Every day is another opportunity.')).toBeTruthy();
      const card = screen.getByTestId('insights-card-consistency');
      expect(within(card).getByText('Monthly habits')).toBeTruthy();
      expect(within(card).getByText('30 days')).toBeTruthy();
      expect(within(card).getByLabelText('November 16: 3 recorded habits')).toBeTruthy();
      expect(within(card).getByLabelText('November 5: 0 recorded habits')).toBeTruthy();
      // Days after today are not buttons
      expect(within(card).getByLabelText('November 25').props.accessibilityState?.disabled).toBe(
        true
      );
      // Meals, water and steps were each logged on 3 of the 18 days so far
      expect(within(card).getAllByText('3/18')).toHaveLength(3);
      expect(within(card).getByText('Nutrition')).toBeTruthy();
      expect(within(card).getByText('1 habit')).toBeTruthy();
      expect(within(card).getByText('Logging consistency, not health quality')).toBeTruthy();
    });

    it('switches the calendar filter and explains a tapped day', async () => {
      const screen = await render(<AnalyticsScreen />);
      await openTab(screen, 'Month');
      await fireEvent.press(screen.getByTestId('insights-cal-day-16'));
      expect(screen.getByTestId('insights-cal-note')).toHaveTextContent(
        '16 Nov · Food, Water, Steps recorded'
      );
      await fireEvent.press(screen.getByTestId('insights-habit-filter-water'));
      expect(screen.getByText('Not logged')).toBeTruthy();
      expect(screen.getByText('Logged')).toBeTruthy();
      expect(screen.queryByText('2 habits')).toBeNull();
      expect(screen.getByTestId('insights-cal-note')).toHaveTextContent(
        'Logging consistency, not health quality'
      );
      await fireEvent.press(screen.getByTestId('insights-habit-filter-all'));
      expect(screen.getByText('3 habits')).toBeTruthy();
    });

    it('draws one nutrition bar per calendar week with the goal in the footer', async () => {
      const screen = await render(<AnalyticsScreen />);
      await openTab(screen, 'Month');
      const card = screen.getByTestId('insights-card-nutrition');
      expect(within(card).getByText('Daily logged average')).toBeTruthy();
      expect(within(card).getByText('Goal · 2,000 kcal/day')).toBeTruthy();
      // 29–30 Nov and 22–28 Nov have not started: no bars to tap
      expect(screen.queryByTestId('insights-nutrition-chart-bar-3')).toBeNull();
      await fireEvent.press(screen.getByTestId('insights-nutrition-chart-bar-2'));
      expect(screen.getByTestId('insights-nutrition-chart-value')).toHaveTextContent(
        '15–21 Nov · 1,933 kcal/day'
      );
      expect(
        within(screen.getByTestId('insights-card-hydration')).getByText(/ L recorded$/)
      ).toBeTruthy();
    });

    it('shows movement totals and the training weeks', async () => {
      const screen = await render(<AnalyticsScreen />);
      await openTab(screen, 'Month');
      const move = screen.getByTestId('insights-card-movement');
      expect(within(move).getByText('Total steps')).toBeTruthy();
      expect(within(move).getByText('26,840')).toBeTruthy();
      expect(within(move).getByLabelText('2/18 goal days')).toBeTruthy();
      const training = screen.getByTestId('insights-card-training');
      expect(within(training).getByText('session')).toBeTruthy();
      expect(within(training).getByText('Workouts this month')).toBeTruthy();
      expect(within(training).getByText('1 week with training · 2 personal records')).toBeTruthy();
      expect(within(training).getByTestId('insights-training-weeks')).toBeTruthy();
      // 17 Nov is in the third calendar week
      expect(within(training).getByLabelText('Workout counts by week: 0, 0, 1, 0, 0')).toBeTruthy();
    });

    it('draws the weight journey of the month with its change and stats', async () => {
      const screen = await render(<AnalyticsScreen />);
      await openTab(screen, 'Month');
      const body = screen.getByTestId('insights-card-body');
      expect(within(body).getByText('−0.6 kg')).toBeTruthy();
      expect(within(body).getByText('This month')).toBeTruthy();
      expect(within(body).getByText('Last recorded · 18 Nov')).toBeTruthy();
      expect(within(body).getByText('Starting weight')).toBeTruthy();
      expect(within(body).getByText('To goal')).toBeTruthy();
      expect(within(body).getByTestId('insights-weight-chart')).toBeTruthy();
    });

    it('replaces the chart with a short line under two weigh-ins but keeps the stats', async () => {
      (useDailyLog as jest.Mock).mockReturnValue({
        todayStr: TODAY,
        dailyLogs: { '2026-11-16': weekLogs['2026-11-16'] },
      });
      const screen = await render(<AnalyticsScreen />);
      await openTab(screen, 'Month');
      const body = screen.getByTestId('insights-card-body');
      expect(
        within(body).getByText('Log two weigh-ins this month to see your trend.')
      ).toBeTruthy();
      expect(within(body).queryByTestId('insights-weight-chart')).toBeNull();
      expect(within(body).getByText('Goal')).toBeTruthy();
    });

    it('opens the detail page from a month card', async () => {
      const screen = await render(<AnalyticsScreen />);
      await openTab(screen, 'Month');
      await fireEvent.press(screen.getByTestId('insights-card-movement'));
      expect(screen.getByLabelText('Back')).toBeTruthy();
    });
  });

  describe('Year', () => {
    it('shows the year, the year to date line, the mountain hero and the yearly coach copy', async () => {
      (useDailyLog as jest.Mock).mockReturnValue({
        todayStr: TODAY,
        dailyLogs: fillDays('2026-01-01', '2026-11-17'),
      });
      const screen = await render(<AnalyticsScreen onOpenCoach={jest.fn()} />);
      await openTab(screen, 'Year');
      expect(screen.getByTestId('insights-period-label')).toHaveTextContent('2026');
      expect(screen.getByTestId('insights-period-sub-label')).toHaveTextContent(
        '1 Jan – 18 Nov · Year to date'
      );
      const hero = screen.getByTestId('insights-hero');
      expect(within(hero).getByText('Your year in review')).toBeTruthy();
      expect(within(hero).getByText("Look how far you've come.")).toBeTruthy();
      expect(within(hero).getByLabelText('Mountain journey illustration')).toBeTruthy();
      const coach = screen.getByTestId('insights-card-coach');
      expect(within(coach).getByText('Your yearly reflection')).toBeTruthy();
      expect(within(coach).getByText('A year of little steps.')).toBeTruthy();
    });

    it('renders the month grid with coverage and the partial month', async () => {
      const screen = await render(<AnalyticsScreen />);
      await openTab(screen, 'Year');
      expect(screen.getByText('A year of showing up')).toBeTruthy();
      expect(screen.getByText('See how your logging habits evolved.')).toBeTruthy();
      const card = screen.getByTestId('insights-card-consistency');
      expect(within(card).getByText('Habit consistency')).toBeTruthy();
      expect(within(card).getByText('322 elapsed days')).toBeTruthy();
      expect(within(card).getByText('Nov*')).toBeTruthy();
      expect(within(card).getByText('Dec')).toBeTruthy();
      expect(within(card).getByText('Less recorded')).toBeTruthy();
      expect(within(card).getByText('Tap a month to explore')).toBeTruthy();
      expect(within(card).getAllByText('3/322')).toHaveLength(3);
      expect(within(card).getByText('Nutrition days')).toBeTruthy();
      expect(
        within(card).getByText('Logging coverage, not a health score. November is partial.')
      ).toBeTruthy();
      // A month that has not started is not tappable
      expect(screen.getByTestId('insights-month-tile-11').props.accessibilityState?.disabled).toBe(
        true
      );
    });

    it('filters the grid by habit', async () => {
      (useDailyLog as jest.Mock).mockReturnValue({
        todayStr: TODAY,
        dailyLogs: {
          '2026-11-16': { meals: [{ name: 'Dal', calories: 300 }], steps: 0, waterMl: 0 },
        },
      });
      const filtered = await render(<AnalyticsScreen />);
      await openTab(filtered, 'Year');
      // One meal day out of 18 started days, three habits: 1 of 54
      expect(within(filtered.getByTestId('insights-month-tile-10')).getByText('2%')).toBeTruthy();
      await fireEvent.press(filtered.getByTestId('insights-habit-filter-food'));
      expect(within(filtered.getByTestId('insights-month-tile-10')).getByText('6%')).toBeTruthy();
      await fireEvent.press(filtered.getByTestId('insights-habit-filter-water'));
      expect(within(filtered.getByTestId('insights-month-tile-10')).getByText('0%')).toBeTruthy();
    });

    it('opens the Month tab at the tapped month', async () => {
      const screen = await render(<AnalyticsScreen />);
      await openTab(screen, 'Year');
      await fireEvent.press(screen.getByTestId('insights-month-tile-0'));
      expect(screen.getByTestId('insights-period-label')).toHaveTextContent('January 2026');
      // January holds no records, so the quiet-chapter hero shows for it
      expect(
        within(screen.getByTestId('insights-hero')).getByText('Your selected month')
      ).toBeTruthy();
      expect(screen.getByLabelText('Next month').props.accessibilityState?.disabled).toBe(false);
    });

    it('opens the current month from its tile', async () => {
      const screen = await render(<AnalyticsScreen />);
      await openTab(screen, 'Year');
      await fireEvent.press(screen.getByTestId('insights-month-tile-10'));
      expect(screen.getByTestId('insights-period-label')).toHaveTextContent('November 2026');
      expect(screen.getByLabelText('Next month').props.accessibilityState?.disabled).toBe(true);
    });

    it('shows the yearly balance, movement, training and journey cards', async () => {
      const screen = await render(<AnalyticsScreen />);
      await openTab(screen, 'Year');
      expect(screen.getByText('Your recorded daily habits across the year.')).toBeTruthy();
      const nutrition = screen.getByTestId('insights-card-nutrition');
      expect(within(nutrition).getByText('Goal · 2,000 kcal/day')).toBeTruthy();
      const hydration = screen.getByTestId('insights-card-hydration');
      expect(within(hydration).getByText('Goal · 2.5 L/day')).toBeTruthy();
      await fireEvent.press(screen.getByTestId('insights-nutrition-chart-bar-10'));
      expect(screen.getByTestId('insights-nutrition-chart-value')).toHaveTextContent(
        'Nov: 1,933 kcal'
      );
      expect(screen.getByText('The small efforts that add up.')).toBeTruthy();
      const move = screen.getByTestId('insights-card-movement');
      expect(within(move).getByText('Daily logged average')).toBeTruthy();
      expect(within(move).getByLabelText('2/3 logged goal days')).toBeTruthy();
      expect(within(move).getByText('26,840')).toBeTruthy();
      expect(within(move).getByText('8,000 steps')).toBeTruthy();
      const training = screen.getByTestId('insights-card-training');
      expect(within(training).getByText('Workouts this year')).toBeTruthy();
      expect(within(training).getByText('1/11')).toBeTruthy();
      expect(within(training).getByText('Months trained')).toBeTruthy();
      expect(screen.getByText('Change happens over time.')).toBeTruthy();
      const body = screen.getByTestId('insights-card-body');
      expect(within(body).getByText('This year')).toBeTruthy();
      expect(within(body).getByText('Year start')).toBeTruthy();
      expect(within(body).getByText('Goal weight')).toBeTruthy();
    });

    it('shows the personal-records row and opens the activity details from it', async () => {
      const screen = await render(<AnalyticsScreen />);
      await openTab(screen, 'Year');
      const row = screen.getByTestId('insights-pr-row');
      expect(within(row).getByText('2 personal records')).toBeTruthy();
      expect(within(row).getByText('Recorded milestones this year')).toBeTruthy();
      await fireEvent.press(row);
      expect(screen.getByLabelText('Back')).toBeTruthy();
    });

    it('hides the personal-records row without records', async () => {
      (useOptionalTraining as jest.Mock).mockReturnValue({
        ...trainingMock,
        sessions: [{ ...session, prCount: 0 }],
      });
      const screen = await render(<AnalyticsScreen />);
      await openTab(screen, 'Year');
      expect(screen.queryByTestId('insights-pr-row')).toBeNull();
    });
  });
});

describe('AnalyticsScreen states', () => {
  const trainingMock = (weeklyWorkoutGoal = 3, sessions: any[] = [session]) => ({
    settings: { weeklyWorkoutGoal, muscleSetTarget: 10 },
    customExercises: [],
    sessions,
  });

  const openTab = async (screen: any, name: 'Month' | 'Year') => {
    await act(async () => {
      fireEvent.press(screen.getByRole('tab', { name: `${name} timeframe` }));
    });
  };

  const setLogs = (todayStr: string, dailyLogs: Record<string, any>) =>
    (useDailyLog as jest.Mock).mockReturnValue({ todayStr, dailyLogs });

  beforeEach(() => {
    jest.clearAllMocks();
    (useGoals as jest.Mock).mockReturnValue({ userGoals: mockUserGoals });
    setLogs(TODAY, weekLogs);
    (usePro as jest.Mock).mockReturnValue({ isPro: true, activePlanId: 'pro_annual' });
    (useOptionalTraining as jest.Mock).mockReturnValue(null);
    (useIsOffline as jest.Mock).mockReturnValue(false);
    mockHydrationFails.current = false;
  });

  describe('first-time', () => {
    beforeEach(() => setLogs(TODAY, { [TODAY]: { date: TODAY, meals: [], activities: [] } }));

    it('shows the invitation, the previews and the coach note, with no live cards', async () => {
      const screen = await render(<AnalyticsScreen onOpenCoach={jest.fn()} />);
      const hero = screen.getByTestId('insights-hero');
      expect(within(hero).getByText('A fresh start')).toBeTruthy();
      expect(within(hero).getByText('Your story starts here.')).toBeTruthy();
      expect(within(hero).getByText('No perfect days needed. Just a beginning.')).toBeTruthy();
      expect(screen.getByText('Little things, bigger insights')).toBeTruthy();
      expect(screen.getByText("Here's what will come to life as you log.")).toBeTruthy();
      for (const [title, caption] of [
        ['Nutrition', 'Discover your eating patterns.'],
        ['Hydration', 'Understand your drinking habits.'],
        ['Movement', 'See how your activity adds up.'],
        ['Training', 'Follow your workouts over time.'],
      ]) {
        expect(screen.getByText(title)).toBeTruthy();
        expect(screen.getByText(caption)).toBeTruthy();
      }
      expect(screen.getByText('Your body journey')).toBeTruthy();
      expect(screen.getByText('Your first weigh-in starts your trend.')).toBeTruthy();
      const info = screen.getByTestId('insights-coach-info');
      expect(within(info).getByText('Nomzo is here for your journey.')).toBeTruthy();
      expect(
        within(info).getByText(
          'Personal reflections will appear here once you have enough recorded data.'
        )
      ).toBeTruthy();
      expect(screen.getByText('Progress, not perfection.')).toBeTruthy();
      // The tabs and the navigator stay; the live cards and the coach button do not
      expect(screen.getByTestId('insights-period-label')).toHaveTextContent('This week');
      expect(screen.queryByTestId('insights-card-nutrition')).toBeNull();
      expect(screen.queryByTestId('insights-coach-action')).toBeNull();
    });

    it('calls onLogFirstEntry from the button', async () => {
      const onLogFirstEntry = jest.fn();
      const screen = await render(<AnalyticsScreen onLogFirstEntry={onLogFirstEntry} />);
      await fireEvent.press(screen.getByLabelText('Log your first entry'));
      expect(onLogFirstEntry).toHaveBeenCalledTimes(1);
    });

    it('hides the button without a handler', async () => {
      const screen = await render(<AnalyticsScreen />);
      expect(screen.queryByLabelText('Log your first entry')).toBeNull();
    });

    it('also shows in the Month and Year views', async () => {
      const screen = await render(<AnalyticsScreen />);
      await openTab(screen, 'Month');
      expect(screen.getByText('Your story starts here.')).toBeTruthy();
      expect(screen.getByTestId('insights-period-label')).toHaveTextContent('November 2026');
      await openTab(screen, 'Year');
      expect(screen.getByText('Your story starts here.')).toBeTruthy();
    });

    it('ends as soon as a training session exists', async () => {
      (useOptionalTraining as jest.Mock).mockReturnValue(trainingMock());
      const screen = await render(<AnalyticsScreen />);
      expect(screen.queryByText('Your story starts here.')).toBeNull();
    });
  });

  describe('empty period', () => {
    const logs = {
      ...weekLogs,
      '2026-11-03': { date: '2026-11-03', meals: [{ name: 'Dal', calories: 500 }] },
    };

    const goBack = async (screen: any, times: number) => {
      for (let i = 0; i < times; i++) await fireEvent.press(screen.getByLabelText('Previous week'));
    };

    it('shows the quiet chapter for a week with no records', async () => {
      setLogs(TODAY, logs);
      const screen = await render(<AnalyticsScreen onOpenCoach={jest.fn()} />);
      await goBack(screen, 1);
      expect(screen.getByTestId('insights-period-label')).toHaveTextContent('9 – 15 Nov 2026');
      const hero = screen.getByTestId('insights-hero');
      expect(within(hero).getByText('Your selected week')).toBeTruthy();
      expect(within(hero).getByText('A quiet chapter.')).toBeTruthy();
      expect(
        within(hero).getByText(
          'There are no recorded entries for this week. Your insights from other weeks are still here whenever you need them.'
        )
      ).toBeTruthy();
      expect(screen.getByText('Only records within 9–15 November are included here.')).toBeTruthy();
      expect(screen.getByText("This week's overview")).toBeTruthy();
      expect(screen.getByText('No records for the selected dates.')).toBeTruthy();
      for (const sub of [
        'No meals logged',
        'No drinks logged',
        'No step records',
        'No weigh-ins',
      ]) {
        expect(screen.getByText(sub)).toBeTruthy();
      }
      // No training module: no Training row
      expect(screen.queryByText('No workouts logged')).toBeNull();
      expect(screen.getAllByText('No data')).toHaveLength(4);
      expect(screen.getByText('Explore your recorded habits day by day.')).toBeTruthy();
      const info = screen.getByTestId('insights-coach-info');
      expect(within(info).getByText('A moment with Nomzo')).toBeTruthy();
      expect(screen.queryByTestId('insights-coach-action')).toBeNull();
    });

    it('lists the Training row only with the training module', async () => {
      setLogs(TODAY, logs);
      (useOptionalTraining as jest.Mock).mockReturnValue(trainingMock(3, []));
      const screen = await render(<AnalyticsScreen />);
      await goBack(screen, 1);
      expect(screen.getByText('No workouts logged')).toBeTruthy();
      expect(screen.getAllByText('No data')).toHaveLength(5);
    });

    it('jumps to the latest recorded week and back with Choose another date', async () => {
      setLogs(TODAY, logs);
      const screen = await render(<AnalyticsScreen />);
      await goBack(screen, 1);
      await fireEvent.press(screen.getByLabelText('View latest recorded week'));
      // 2-8 Nov holds the meal of the 3rd (and little else, so the partial range label shows)
      expect(screen.getByTestId('insights-period-label')).toHaveTextContent('2 – 8 November 2026');
      expect(screen.queryByText('A quiet chapter.')).toBeNull();
      await goBack(screen, 1);
      expect(screen.getByText('A quiet chapter.')).toBeTruthy();
      await fireEvent.press(screen.getByLabelText('Choose another date'));
      expect(screen.getByTestId('insights-period-label')).toHaveTextContent('This week');
    });

    it('hides View latest without an earlier record and the date link on the current period', async () => {
      setLogs(TODAY, {
        [TODAY]: { date: TODAY, meals: [], activities: [] },
        '2026-12-30': { meals: [], steps: 5 },
      });
      const screen = await render(<AnalyticsScreen />);
      // A record dated after today makes data exist elsewhere; the current week is empty
      expect(screen.getByText('A quiet chapter.')).toBeTruthy();
      expect(screen.queryByLabelText('View latest recorded week')).toBeNull();
      expect(screen.queryByLabelText('Choose another date')).toBeNull();
    });

    it('opens the Today tab from Your past entries', async () => {
      const onOpenToday = jest.fn();
      setLogs(TODAY, logs);
      const screen = await render(<AnalyticsScreen onOpenToday={onOpenToday} />);
      await goBack(screen, 1);
      await fireEvent.press(screen.getByLabelText('Your past entries'));
      expect(onOpenToday).toHaveBeenCalledTimes(1);
    });

    it('words the Month and Year versions', async () => {
      setLogs(TODAY, {
        '2026-09-10': { date: '2026-09-10', meals: [{ name: 'Dal', calories: 400 }] },
      });
      const screen = await render(<AnalyticsScreen />);
      await openTab(screen, 'Month');
      expect(screen.getByTestId('insights-period-label')).toHaveTextContent('November 2026');
      expect(
        within(screen.getByTestId('insights-hero')).getByText('Your selected month')
      ).toBeTruthy();
      expect(screen.getByText("This month's overview")).toBeTruthy();
      expect(screen.getByText('Only records within November 2026 are included here.')).toBeTruthy();
      await fireEvent.press(screen.getByLabelText('View latest recorded month'));
      expect(screen.getByTestId('insights-period-label')).toHaveTextContent('September 2026');
    });

    it('words the Year version', async () => {
      setLogs(TODAY, {
        '2025-03-10': { date: '2025-03-10', meals: [{ name: 'Dal', calories: 400 }] },
      });
      const year = await render(<AnalyticsScreen />);
      await openTab(year, 'Year');
      expect(
        within(year.getByTestId('insights-hero')).getByText('Your selected year')
      ).toBeTruthy();
      await fireEvent.press(year.getByLabelText('View latest recorded year'));
      expect(year.getByTestId('insights-period-label')).toHaveTextContent('2025');
    });
  });

  describe('partial data', () => {
    const TODAY2 = '2026-12-14'; // Monday; 7-13 Dec is the week before
    const partialLogs = () => ({
      ...Object.fromEntries(
        ['07', '08', '09', '10', '11', '12', '13'].map(d => [
          `2026-12-${d}`,
          { date: `2026-12-${d}`, meals: [], activities: [], steps: 6791, waterMl: 0 },
        ])
      ),
      '2026-12-10': {
        date: '2026-12-10',
        meals: [{ name: 'Dal', calories: 550 }],
        steps: 6791,
        waterMl: 0,
        activities: [],
      },
      '2026-12-11': {
        date: '2026-12-11',
        meals: [{ name: 'Rice', calories: 640 }],
        steps: 6791,
        waterMl: 800,
        activities: [],
      },
      '2026-12-12': {
        date: '2026-12-12',
        meals: [{ name: 'Roti', calories: 135 }],
        steps: 6791,
        waterMl: 800,
        activities: [],
      },
      '2026-10-01': { date: '2026-10-01', meals: [], activities: [], weightKg: 87 },
    });

    const renderLastWeek = async (extra: Record<string, any> = {}) => {
      setLogs(TODAY2, { ...partialLogs(), ...extra });
      (useGoals as jest.Mock).mockReturnValue({
        userGoals: { ...mockUserGoals, stepGoal: 6000, waterGoalMl: 3300, targetWeightKg: 90 },
      });
      (useOptionalTraining as jest.Mock).mockReturnValue(trainingMock(5));
      const screen = await render(<AnalyticsScreen onOpenCoach={jest.fn()} />);
      await fireEvent.press(screen.getByLabelText('Previous week'));
      return screen;
    };

    it('shows the range label, the partial hero, the notice and the coach copy', async () => {
      const screen = await renderLastWeek();
      expect(screen.getByTestId('insights-period-label')).toHaveTextContent('7 – 13 December 2026');
      const hero = screen.getByTestId('insights-hero');
      expect(within(hero).getByText('Your weekly reflection')).toBeTruthy();
      expect(within(hero).getByText('Every entry adds a little clarity.')).toBeTruthy();
      expect(
        within(hero).getByText(
          "You've recorded movement every day. More food and water entries will help complete the picture."
        )
      ).toBeTruthy();
      expect(within(hero).getByText('A reflection based on available records')).toBeTruthy();
      const notice = screen.getByTestId('insights-partial-notice');
      expect(within(notice).getByText('Your week is still taking shape')).toBeTruthy();
      expect(within(notice).getByText('Missing entries are not counted as zero.')).toBeTruthy();
      const coach = screen.getByTestId('insights-card-coach');
      expect(within(coach).getByText('Start with what you know.')).toBeTruthy();
      expect(
        within(coach).getByText(
          'Explore your recorded movement and find a small way to make logging easier.'
        )
      ).toBeTruthy();
    });

    it('averages over logged days and says the data is limited', async () => {
      const screen = await renderLastWeek();
      const nutrition = screen.getByTestId('insights-card-nutrition');
      expect(within(nutrition).getByText('Avg. on logged days')).toBeTruthy();
      expect(within(nutrition).getByText('3 of 7 days logged')).toBeTruthy();
      expect(within(nutrition).getByText('Limited data')).toBeTruthy();
      const hydration = screen.getByTestId('insights-card-hydration');
      expect(within(hydration).getByText('Avg. on logged days')).toBeTruthy();
      expect(within(hydration).getByText('2 of 7 days logged')).toBeTruthy();
      expect(within(hydration).getByText('Limited data')).toBeTruthy();
      expect(within(hydration).getByLabelText('Daily goal 3.3 L')).toBeTruthy();
      expect(
        within(screen.getByTestId('insights-card-movement')).getByText('Daily average · 7/7 days')
      ).toBeTruthy();
    });

    it('shows the last earlier weigh-in when the week has none', async () => {
      const screen = await renderLastWeek();
      const body = screen.getByTestId('insights-card-body');
      expect(within(body).getByText('No weigh-in')).toBeTruthy();
      expect(within(body).getByText('In this selected week')).toBeTruthy();
      expect(within(body).getByText('Last known')).toBeTruthy();
      expect(within(body).getByText('Last recorded weight')).toBeTruthy();
      expect(within(body).getByText('87.0')).toBeTruthy();
      expect(within(body).getByText('1 Oct 2026')).toBeTruthy();
      expect(within(body).getByText('Goal · 90 kg')).toBeTruthy();
      expect(within(body).getByText('Earlier record · not part of this week')).toBeTruthy();
    });

    it('keeps the normal weight card when the week has a weigh-in', async () => {
      const screen = await renderLastWeek({
        '2026-12-09': { date: '2026-12-09', meals: [], activities: [], weightKg: 86.5 },
      });
      const body = screen.getByTestId('insights-card-body');
      expect(within(body).queryByText('No weigh-in')).toBeNull();
      expect(within(body).getByText('Last recorded · 9 Dec')).toBeTruthy();
    });

    it('is not partial when food or water appear on half the days or more', async () => {
      const dense = fillDays('2026-12-07', '2026-12-13');
      setLogs(TODAY2, dense);
      const screen = await render(<AnalyticsScreen />);
      await fireEvent.press(screen.getByLabelText('Previous week'));
      expect(screen.queryByTestId('insights-partial-notice')).toBeNull();
      expect(screen.getByTestId('insights-period-label')).toHaveTextContent('Last week');
    });

    it('shows the notice and the partial hero in Month too', async () => {
      setLogs(TODAY2, partialLogs());
      const screen = await render(<AnalyticsScreen />);
      await openTab(screen, 'Month');
      expect(screen.getByTestId('insights-period-label')).toHaveTextContent('December 2026');
      expect(screen.getByText('Your month is still taking shape')).toBeTruthy();
      expect(screen.getByText('Every entry adds a little clarity.')).toBeTruthy();
    });
  });

  describe('goals not configured', () => {
    const logs = {
      ...fillDays('2026-11-16', '2026-11-17'),
      '2026-11-16': {
        ...fillDays('2026-11-16', '2026-11-16')['2026-11-16'],
        weightKg: 91.5,
      },
      '2026-11-18': { date: '2026-11-18', meals: [], activities: [], weightKg: 91.2 },
    };
    const missing = (extra: Record<string, any> = {}) => ({
      ...mockUserGoals,
      stepGoal: 6000,
      dailyCalorieBudget: 0,
      waterGoalMl: 0,
      targetWeightKg: 0,
      ...extra,
    });

    const renderMissing = async (props: Record<string, any> = {}) => {
      setLogs(TODAY, logs);
      (useGoals as jest.Mock).mockReturnValue({ userGoals: missing() });
      (useOptionalTraining as jest.Mock).mockReturnValue(
        trainingMock(0, [session, { ...session, id: 's2' }])
      );
      return render(<AnalyticsScreen onOpenCoach={jest.fn()} {...props} />);
    };

    beforeEach(() => {
      (usePro as jest.Mock).mockReturnValue({ isPro: true, activePlanId: 'pro_annual' });
    });

    it('shows the compass hero, the banner and the goal-less cards', async () => {
      const screen = await renderMissing();
      const hero = screen.getByTestId('insights-hero');
      expect(within(hero).getByText('Find your own rhythm.')).toBeTruthy();
      expect(
        within(hero).getByText(
          'Your recorded habits tell a story, even before you choose your targets.'
        )
      ).toBeTruthy();
      expect(within(hero).getByText('A reflection based on your recorded habits')).toBeTruthy();
      const banner = screen.getByTestId('insights-goal-banner');
      expect(within(banner).getByText('Make it personal')).toBeTruthy();
      expect(within(banner).getByText('1 of 5 goals set')).toBeTruthy();
      expect(screen.getByText('Understand your daily habits, at your pace.')).toBeTruthy();
      const nutrition = screen.getByTestId('insights-card-nutrition');
      expect(within(nutrition).getByText('No calorie goal yet')).toBeTruthy();
      expect(within(nutrition).queryByText('Target zone')).toBeNull();
      expect(
        within(screen.getByTestId('insights-card-hydration')).getByText('No water goal yet')
      ).toBeTruthy();
      const training = screen.getByTestId('insights-card-training');
      expect(within(training).getByText('2')).toBeTruthy();
      expect(within(training).getByText('sessions')).toBeTruthy();
      expect(within(training).getByText('Workouts this week')).toBeTruthy();
      expect(within(training).getByText('No weekly workout goal')).toBeTruthy();
      const body = screen.getByTestId('insights-card-body');
      expect(within(body).getByText('No weight goal')).toBeTruthy();
      expect(within(body).getByText('Weight goal is optional')).toBeTruthy();
      expect(within(body).getByText('Last recorded · 18 Nov')).toBeTruthy();
      const coach = screen.getByTestId('insights-card-coach');
      expect(within(coach).getByText('Your goals, your pace.')).toBeTruthy();
      expect(
        within(coach).getByText(
          'Explore your recorded patterns and decide which habits you want to focus on.'
        )
      ).toBeTruthy();
      // The step goal is set: the movement card keeps its target
      expect(
        within(screen.getByTestId('insights-card-movement')).getByText('6,000 steps')
      ).toBeTruthy();
    });

    it('sends the banner button and every Set goal link to onOpenGoals', async () => {
      const onOpenGoals = jest.fn();
      const screen = await renderMissing({ onOpenGoals });
      await fireEvent.press(screen.getByLabelText('Explore your goals'));
      expect(onOpenGoals).toHaveBeenCalledTimes(1);
      for (const id of ['calories', 'water', 'workouts', 'weight']) {
        await fireEvent.press(screen.getByTestId(`insights-set-goal-${id}`));
      }
      expect(onOpenGoals).toHaveBeenCalledTimes(5);
      expect(screen.queryByTestId('insights-set-goal-steps')).toBeNull();
    });

    it('swaps the movement ring for days logged without a step goal', async () => {
      setLogs(TODAY, logs);
      (useGoals as jest.Mock).mockReturnValue({ userGoals: missing({ stepGoal: 0 }) });
      const onOpenGoals = jest.fn();
      const screen = await render(<AnalyticsScreen onOpenGoals={onOpenGoals} />);
      const movement = screen.getByTestId('insights-card-movement');
      expect(within(movement).getByText('No daily step goal')).toBeTruthy();
      expect(within(movement).queryByText(/above your goal|below your goal/)).toBeNull();
      expect(within(movement).queryByText('6,000 steps')).toBeNull();
      await fireEvent.press(screen.getByTestId('insights-set-goal-steps'));
      expect(onOpenGoals).toHaveBeenCalledTimes(1);
      expect(screen.getByText('1 of 5 goals set')).toBeTruthy();
    });

    it('does not show the banner when every goal is set', async () => {
      setLogs(TODAY, logs);
      const screen = await render(<AnalyticsScreen />);
      expect(screen.queryByTestId('insights-goal-banner')).toBeNull();
      expect(screen.queryByText('Find your own rhythm.')).toBeNull();
    });

    it('lets the partial copy win when both modifiers apply', async () => {
      const TODAY2 = '2026-12-14';
      setLogs(TODAY2, {
        '2026-12-10': {
          date: '2026-12-10',
          meals: [{ name: 'Dal', calories: 500 }],
          steps: 5000,
          waterMl: 0,
          activities: [],
        },
      });
      (useGoals as jest.Mock).mockReturnValue({ userGoals: missing() });
      const screen = await render(<AnalyticsScreen onOpenCoach={jest.fn()} />);
      await fireEvent.press(screen.getByLabelText('Previous week'));
      expect(screen.getByText('Every entry adds a little clarity.')).toBeTruthy();
      expect(screen.queryByText('Find your own rhythm.')).toBeNull();
      expect(screen.getByTestId('insights-partial-notice')).toBeTruthy();
      expect(screen.getByTestId('insights-goal-banner')).toBeTruthy();
      const coach = screen.getByTestId('insights-card-coach');
      expect(within(coach).getByText('Start with what you know.')).toBeTruthy();
      expect(
        within(screen.getByTestId('insights-card-nutrition')).getByText('Limited data')
      ).toBeTruthy();
      expect(
        within(screen.getByTestId('insights-card-nutrition')).getByText('No calorie goal yet')
      ).toBeTruthy();
    });
  });

  describe('loading skeleton', () => {
    it('shows the real header and section titles over placeholders while data is not ready', async () => {
      (useDailyLog as jest.Mock).mockReturnValue({
        todayStr: TODAY,
        dailyLogs: {},
        isDailyLogHydrated: false,
      });
      const screen = await render(<AnalyticsScreen onOpenCoach={jest.fn()} />);
      expect(screen.getByText('Insights')).toBeTruthy();
      expect(screen.getByTestId('insights-period-label')).toHaveTextContent('This week');
      expect(screen.getByTestId('insights-skeleton')).toBeTruthy();
      expect(screen.getByText('Your weekly reflection')).toBeTruthy();
      expect(screen.getByText('Preparing your insights...')).toBeTruthy();
      expect(screen.getByText('Everyday balance')).toBeTruthy();
      expect(screen.getByText('Nutrition')).toBeTruthy();
      expect(screen.getByText('Hydration')).toBeTruthy();
      expect(screen.getByText('A moment with Nomzo')).toBeTruthy();
      expect(screen.queryByTestId('insights-hero')).toBeNull();
      expect(screen.queryByTestId('insights-card-nutrition')).toBeNull();
    });

    it('adapts the placeholders to Month and leaves out cards the screen would not show', async () => {
      (useDailyLog as jest.Mock).mockReturnValue({
        todayStr: TODAY,
        dailyLogs: {},
        isDailyLogHydrated: false,
      });
      const screen = await render(<AnalyticsScreen />);
      await fireEvent.press(screen.getByRole('tab', { name: 'Month timeframe' }));
      expect(screen.getByText('Your monthly reflection')).toBeTruthy();
      expect(screen.getByText('Your consistency')).toBeTruthy();
      expect(screen.queryByText('Training')).toBeNull();
      expect(screen.queryByText('A moment with Nomzo')).toBeNull();
    });

    it('shows the overview once the flag is true', async () => {
      (useDailyLog as jest.Mock).mockReturnValue({
        todayStr: TODAY,
        dailyLogs: weekLogs,
        isDailyLogHydrated: true,
      });
      const screen = await render(<AnalyticsScreen />);
      expect(screen.queryByTestId('insights-skeleton')).toBeNull();
      expect(screen.getByTestId('insights-hero')).toBeTruthy();
    });
  });

  describe('offline', () => {
    const stamped = {
      ...weekLogs,
      '2026-11-17': {
        ...weekLogs['2026-11-17'],
        waterEntries: [
          {
            id: 'w1',
            amountMl: 250,
            beverageType: 'water',
            loggedAt: new Date(2026, 10, 17, 20, 40).toISOString(),
          },
        ],
      },
    };

    it('shows the banner, the saved reflection, the last-saved row and the coach variant', async () => {
      (useIsOffline as jest.Mock).mockReturnValue(true);
      (useDailyLog as jest.Mock).mockReturnValue({ todayStr: TODAY, dailyLogs: stamped });
      const screen = await render(<AnalyticsScreen onOpenCoach={jest.fn()} />);
      const banner = screen.getByTestId('insights-offline-banner');
      expect(within(banner).getByText("You're offline")).toBeTruthy();
      expect(
        within(banner).getByText(
          'Saved insights are still available. You can keep logging as usual.'
        )
      ).toBeTruthy();
      const hero = screen.getByTestId('insights-hero');
      expect(within(hero).getByText('Your saved weekly reflection')).toBeTruthy();
      expect(
        within(hero).getByText(/was your strongest recorded habit in your last saved overview/)
      ).toBeTruthy();
      expect(within(hero).getByText('Based on your last saved records')).toBeTruthy();
      expect(screen.getByTestId('insights-last-saved')).toHaveTextContent(
        'Last saved · 17 Nov, 8:40 PM'
      );
      const coach = screen.getByTestId('insights-card-coach');
      expect(within(coach).getByText('A little space to reflect.')).toBeTruthy();
      expect(
        within(coach).getByText(
          'Nomzo needs a connection to create a new reflection. Your saved insights are still here.'
        )
      ).toBeTruthy();
      expect(within(coach).getByText('Available when you reconnect')).toBeTruthy();
      expect(screen.queryByTestId('insights-coach-action')).toBeNull();
    });

    it('hides the last-saved row when no entry has a time', async () => {
      (useIsOffline as jest.Mock).mockReturnValue(true);
      const screen = await render(<AnalyticsScreen />);
      expect(screen.getByTestId('insights-offline-banner')).toBeTruthy();
      expect(screen.queryByTestId('insights-last-saved')).toBeNull();
    });

    it('words the Month and Year eyebrow as saved', async () => {
      (useIsOffline as jest.Mock).mockReturnValue(true);
      const screen = await render(<AnalyticsScreen />);
      await fireEvent.press(screen.getByRole('tab', { name: 'Month timeframe' }));
      expect(screen.getByText('Your saved monthly reflection')).toBeTruthy();
    });

    it('is not shown while online', async () => {
      const screen = await render(<AnalyticsScreen onOpenCoach={jest.fn()} />);
      expect(screen.queryByTestId('insights-offline-banner')).toBeNull();
      expect(screen.getByTestId('insights-coach-action')).toBeTruthy();
    });
  });

  describe('a card that fails to render', () => {
    let errorSpy: jest.SpyInstance;
    let warnSpy: jest.SpyInstance;
    beforeEach(() => {
      errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
      warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    });
    afterEach(() => {
      errorSpy.mockRestore();
      warnSpy.mockRestore();
    });

    it("shows Couldn't load in that card only, and Try again brings it back", async () => {
      mockHydrationFails.current = true;
      const screen = await render(<AnalyticsScreen />);
      const failed = screen.getByTestId('insights-card-error-hydration');
      expect(within(failed).getByText("Couldn't load")).toBeTruthy();
      expect(
        within(failed).getByText('Your hydration summary is temporarily unavailable.')
      ).toBeTruthy();
      expect(screen.queryByTestId('insights-card-hydration')).toBeNull();
      // The rest of the screen is intact
      expect(screen.getByTestId('insights-card-nutrition')).toBeTruthy();
      expect(screen.getByTestId('insights-card-movement')).toBeTruthy();

      mockHydrationFails.current = false;
      await fireEvent.press(screen.getByTestId('insights-card-retry-hydration'));
      expect(screen.getByTestId('insights-card-hydration')).toBeTruthy();
      expect(screen.queryByTestId('insights-card-error-hydration')).toBeNull();
    });

    it('keeps the card failed while it keeps throwing', async () => {
      mockHydrationFails.current = true;
      const screen = await render(<AnalyticsScreen />);
      await fireEvent.press(screen.getByTestId('insights-card-retry-hydration'));
      expect(screen.getByTestId('insights-card-error-hydration')).toBeTruthy();
    });

    it('works in the Month view too', async () => {
      mockHydrationFails.current = true;
      const screen = await render(<AnalyticsScreen />);
      await fireEvent.press(screen.getByRole('tab', { name: 'Month timeframe' }));
      expect(screen.getByTestId('insights-card-error-hydration')).toBeTruthy();
      expect(screen.getByTestId('insights-card-nutrition')).toBeTruthy();
    });
  });
});
