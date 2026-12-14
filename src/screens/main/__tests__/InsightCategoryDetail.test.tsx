import mockAsyncStorage from '@react-native-async-storage/async-storage/jest/async-storage-mock';
jest.mock('@react-native-async-storage/async-storage', () => mockAsyncStorage);

import React from 'react';
import { render, fireEvent, act, within } from '@testing-library/react-native';

import { InsightCategoryDetail } from '../InsightCategoryDetail';
import { useDailyLog, useGoals } from '@/context';
import { usePro } from '@/features/subscription/hooks/usePro';
import { useOptionalOverlay } from '@/navigation/OverlayContext';
import { useOptionalTraining } from '@/features/training/hooks/useTraining';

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
    impactLight: jest.fn().mockResolvedValue(undefined),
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

jest.mock('@/navigation/OverlayContext', () => ({
  ...jest.requireActual('@/navigation/OverlayContext'),
  useOptionalOverlay: jest.fn(),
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

const entry = (id: string, amountMl: number, beverageType: string) => ({
  id,
  amountMl,
  beverageType,
  loggedAt: '2026-11-16T09:00:00.000Z',
});

const weekLogs = {
  '2026-11-16': {
    meals: [{ name: 'Dal', calories: 1900, protein: 60, carbs: 200, fat: 50 }],
    steps: 6200,
    waterMl: 2500,
    waterEntries: [entry('a', 2000, 'water'), entry('b', 500, 'tea')],
  },
  '2026-11-17': {
    meals: [{ name: 'Rice', calories: 2100, protein: 70, carbs: 260, fat: 60 }],
    steps: 9400,
    waterMl: 2600,
    waterEntries: [entry('c', 2000, 'water'), entry('d', 600, 'tea')],
  },
  '2026-11-18': {
    meals: [{ name: 'Roti', calories: 1800, protein: 50, carbs: 200, fat: 40 }],
    steps: 11240,
    waterMl: 2750,
  },
};

const setLogs = (logs: Record<string, unknown>) =>
  (useDailyLog as jest.Mock).mockReturnValue({ todayStr: TODAY, dailyLogs: logs });

describe('InsightCategoryDetail', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (useGoals as jest.Mock).mockReturnValue({ userGoals: mockUserGoals });
    setLogs(weekLogs);
    (usePro as jest.Mock).mockReturnValue({ isPro: true, activePlanId: 'pro_annual' });
    (useOptionalOverlay as jest.Mock).mockReturnValue(null);
    (useOptionalTraining as jest.Mock).mockReturnValue(null);
  });

  it('shows the Eating title and goes back', async () => {
    const onClose = jest.fn();
    const screen = await render(
      <InsightCategoryDetail category="eating" initialWeekOffset={0} onClose={onClose} />
    );
    expect(screen.getByText('Eating')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Back'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('shows the calorie average, sub line, takeaway and macro rows', async () => {
    const screen = await render(
      <InsightCategoryDetail category="eating" initialWeekOffset={0} onClose={jest.fn()} />
    );
    expect(screen.getByText('16–22 Nov')).toBeTruthy();
    expect(screen.getByText('Calories')).toBeTruthy();
    expect(screen.getByText('2,000')).toBeTruthy();
    expect(screen.getByText('kcal a day')).toBeTruthy();
    expect(screen.getByText('Average of 2 logged days · goal 2,000 kcal')).toBeTruthy();
    expect(screen.getByText('2 of 2 days in your zone.', { exact: false })).toBeTruthy();

    expect(screen.getByText('Protein and macros')).toBeTruthy();
    expect(screen.getByText('65 g')).toBeTruthy();
    expect(screen.getByText('of 90 g')).toBeTruthy();
    expect(screen.getByText('Carbs')).toBeTruthy();
    expect(screen.getByText('Fat')).toBeTruthy();
    expect(screen.getByText(/Macro calories are estimates/)).toBeTruthy();
  });

  it('groups the page into hero, secondary and highlights cards', async () => {
    const screen = await render(
      <InsightCategoryDetail category="eating" initialWeekOffset={0} onClose={jest.fn()} />
    );
    expect(screen.getByTestId('detail-card-hero')).toBeTruthy();
    expect(screen.getByTestId('detail-card-secondary')).toBeTruthy();
    expect(screen.getByTestId('detail-card-highlights')).toBeTruthy();
    expect(
      within(screen.getByTestId('detail-card-secondary')).getByText('Protein and macros')
    ).toBeTruthy();
  });

  it('lists the eating highlights', async () => {
    const screen = await render(
      <InsightCategoryDetail category="eating" initialWeekOffset={0} onClose={jest.fn()} />
    );
    expect(screen.getByText('Highlights')).toBeTruthy();
    expect(screen.getByText('Best day')).toBeTruthy();
    expect(screen.getByText('Tuesday · 2,100 kcal')).toBeTruthy();
    expect(screen.getByText('Lowest logged day')).toBeTruthy();
    expect(screen.getByText('Monday · 1,900 kcal')).toBeTruthy();
    expect(screen.getByText('Days in your zone')).toBeTruthy();
    expect(screen.getAllByText('2 of 2')).toHaveLength(2);
  });

  it('switches to Month and Year and updates the period label', async () => {
    const screen = await render(
      <InsightCategoryDetail category="eating" initialWeekOffset={0} onClose={jest.fn()} />
    );
    await act(async () => {
      fireEvent.press(screen.getByRole('tab', { name: 'Month timeframe' }));
    });
    expect(screen.getByText('November 2026')).toBeTruthy();
    await act(async () => {
      fireEvent.press(screen.getByRole('tab', { name: 'Year timeframe' }));
    });
    expect(screen.getByText('2026')).toBeTruthy();
    expect(screen.getByText('Months logged')).toBeTruthy();
  });

  it('gates Month behind Pro for free users', async () => {
    (usePro as jest.Mock).mockReturnValue({ isPro: false, activePlanId: undefined });
    const screen = await render(
      <InsightCategoryDetail category="eating" initialWeekOffset={0} onClose={jest.fn()} />
    );
    await act(async () => {
      fireEvent.press(screen.getByRole('tab', { name: /Month timeframe \(Nomzo Pro required\)/i }));
    });
    expect(screen.queryByText('November 2026')).toBeNull();
    expect(screen.getByText('16–22 Nov')).toBeTruthy();
  });

  it('starts on the given week and can step forward', async () => {
    const screen = await render(
      <InsightCategoryDetail category="eating" initialWeekOffset={-1} onClose={jest.fn()} />
    );
    expect(screen.getByText('9–15 Nov')).toBeTruthy();
    expect(screen.getByLabelText('Next time period').props.accessibilityState.disabled).toBe(false);
    await fireEvent.press(screen.getByLabelText('Next time period'));
    expect(screen.getByText('16–22 Nov')).toBeTruthy();
    expect(screen.getByLabelText('Next time period').props.accessibilityState.disabled).toBe(true);
  });

  it('shows Hydration with the water average, drink mix and highlights', async () => {
    const screen = await render(
      <InsightCategoryDetail category="hydration" initialWeekOffset={0} onClose={jest.fn()} />
    );
    expect(screen.getByText('Hydration')).toBeTruthy();
    expect(screen.getAllByText('Water')).toHaveLength(2);
    expect(screen.getByText('L a day')).toBeTruthy();
    expect(screen.getByText('Drink mix')).toBeTruthy();
    // Plain water 2.0 + 2.0 L; tea 0.5 + 0.6 L
    expect(screen.getByText('4 L')).toBeTruthy();
    expect(screen.getByText('Other drinks')).toBeTruthy();
    expect(screen.getByText('1.1 L')).toBeTruthy();
    expect(screen.getByText(/Top drink:/)).toBeTruthy();
    expect(screen.getByText(/Only drinks that count toward your goal/)).toBeTruthy();
    expect(screen.getByText('Days you hit your goal')).toBeTruthy();
    expect(screen.getByText('Tuesday · 2.6 L')).toBeTruthy();
  });

  it('hides the top drink when only water was logged', async () => {
    setLogs({ '2026-11-16': { date: '2026-11-16', meals: [], activities: [], waterMl: 2000 } });
    const screen = await render(
      <InsightCategoryDetail category="hydration" initialWeekOffset={0} onClose={jest.fn()} />
    );
    expect(screen.queryByText(/Top drink:/)).toBeNull();
  });

  it('shows an empty state with an action on the current week', async () => {
    const openModal = jest.fn();
    (useOptionalOverlay as jest.Mock).mockReturnValue({ openModal });
    setLogs({});
    const screen = await render(
      <InsightCategoryDetail category="eating" initialWeekOffset={0} onClose={jest.fn()} />
    );
    expect(screen.getByText('Calories')).toBeTruthy();
    expect(screen.getByText('No meals logged this week')).toBeTruthy();
    expect(screen.queryByText('Highlights')).toBeNull();
    await fireEvent.press(screen.getByLabelText('Log food'));
    expect(openModal).toHaveBeenCalledWith({ type: 'foodLog' });
  });

  it('offers the water action on an empty current week only', async () => {
    const openModal = jest.fn();
    (useOptionalOverlay as jest.Mock).mockReturnValue({ openModal });
    setLogs({});
    const current = await render(
      <InsightCategoryDetail category="hydration" initialWeekOffset={0} onClose={jest.fn()} />
    );
    await fireEvent.press(current.getByLabelText('Log water'));
    expect(openModal).toHaveBeenCalledWith({ type: 'waterTracker' });
    await current.unmount();

    const past = await render(
      <InsightCategoryDetail category="hydration" initialWeekOffset={-1} onClose={jest.fn()} />
    );
    expect(past.getByText('No drinks logged in 9–15 Nov')).toBeTruthy();
    expect(past.queryByLabelText('Log water')).toBeNull();
    await past.unmount();
  });

  describe('Activity', () => {
    const training = {
      settings: { weeklyWorkoutGoal: 3 },
      sessions: [
        { id: 'a', date: '2026-11-16' },
        { id: 'b', date: '2026-11-17' },
        { id: 'c', date: '2026-11-17', deleted: true },
        { id: 'd', date: '2026-11-10' },
      ],
    };

    it('shows the title, the step average, sub line and takeaway', async () => {
      const onClose = jest.fn();
      const screen = await render(
        <InsightCategoryDetail category="activity" initialWeekOffset={0} onClose={onClose} />
      );
      expect(screen.getByText('Activity')).toBeTruthy();
      expect(screen.getByText('Steps')).toBeTruthy();
      expect(screen.getByText('7,800')).toBeTruthy();
      expect(screen.getByText('steps a day')).toBeTruthy();
      expect(screen.getByText('Average of 2 logged days · goal 8,000 steps')).toBeTruthy();
      expect(screen.getByText('1 of 2 days hit your goal.', { exact: false })).toBeTruthy();
      await fireEvent.press(screen.getByLabelText('Back'));
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('shows the movement stats and the step highlights', async () => {
      const screen = await render(
        <InsightCategoryDetail category="activity" initialWeekOffset={0} onClose={jest.fn()} />
      );
      expect(screen.getByText('Movement')).toBeTruthy();
      expect(screen.getByText('Total steps')).toBeTruthy();
      expect(screen.getByText('Distance')).toBeTruthy();
      expect(screen.getByText('Burned')).toBeTruthy();
      expect(screen.getByText(/ km$/)).toBeTruthy();
      expect(screen.getByText(/ kcal$/)).toBeTruthy();
      expect(screen.getByText('Best day')).toBeTruthy();
      expect(screen.getByText('Tuesday · 9,400 steps')).toBeTruthy();
      expect(screen.getByText('Lowest logged day')).toBeTruthy();
      expect(screen.getByText('Monday · 6,200 steps')).toBeTruthy();
      expect(screen.getByText('Days logged')).toBeTruthy();
      expect(screen.getByText('Days you hit your goal')).toBeTruthy();
    });

    it('hides strength training without training data', async () => {
      const screen = await render(
        <InsightCategoryDetail category="activity" initialWeekOffset={0} onClose={jest.fn()} />
      );
      expect(screen.queryByText('Strength training')).toBeNull();
    });

    it('counts workouts in the period and opens the training hub progress screen', async () => {
      const openModal = jest.fn();
      (useOptionalOverlay as jest.Mock).mockReturnValue({ openModal });
      (useOptionalTraining as jest.Mock).mockReturnValue(training);
      const screen = await render(
        <InsightCategoryDetail category="activity" initialWeekOffset={0} onClose={jest.fn()} />
      );
      expect(screen.getByText('Strength training')).toBeTruthy();
      expect(screen.getByText('2 workouts')).toBeTruthy();
      expect(screen.getByText('This week')).toBeTruthy();
      expect(screen.getByText('3 a week')).toBeTruthy();
      await fireEvent.press(screen.getByLabelText('Training progress'));
      expect(openModal).toHaveBeenCalledWith({ type: 'trainingHub', initialScreen: 'progress' });
    });

    it('counts a whole month of workouts', async () => {
      (useOptionalTraining as jest.Mock).mockReturnValue(training);
      const screen = await render(
        <InsightCategoryDetail category="activity" initialWeekOffset={0} onClose={jest.fn()} />
      );
      await act(async () => {
        fireEvent.press(screen.getByRole('tab', { name: 'Month timeframe' }));
      });
      expect(screen.getByText('3 workouts')).toBeTruthy();
      expect(screen.getByText('This month')).toBeTruthy();
    });

    it('offers Add steps on an empty current week only', async () => {
      const openModal = jest.fn();
      (useOptionalOverlay as jest.Mock).mockReturnValue({ openModal });
      setLogs({});
      const current = await render(
        <InsightCategoryDetail category="activity" initialWeekOffset={0} onClose={jest.fn()} />
      );
      expect(current.getByText('No steps this week')).toBeTruthy();
      expect(current.queryByText('Movement')).toBeNull();
      await fireEvent.press(current.getByLabelText('Add steps'));
      expect(openModal).toHaveBeenCalledWith({ type: 'stepTracker' });
      await current.unmount();

      const past = await render(
        <InsightCategoryDetail category="activity" initialWeekOffset={-1} onClose={jest.fn()} />
      );
      expect(past.getByText('No steps in 9–15 Nov')).toBeTruthy();
      expect(past.queryByLabelText('Add steps')).toBeNull();
    });
  });

  describe('Body', () => {
    const bodyLogs = {
      '2026-11-03': { date: '2026-11-03', meals: [], activities: [], weightKg: 80 },
      '2026-11-16': { date: '2026-11-16', meals: [], activities: [], weightKg: 72.8 },
      '2026-11-18': { date: '2026-11-18', meals: [], activities: [], weightKg: 72.2 },
    };

    it('shows the latest weight, the change line and the to-go chip', async () => {
      setLogs(bodyLogs);
      const screen = await render(
        <InsightCategoryDetail category="body" initialWeekOffset={0} onClose={jest.fn()} />
      );
      expect(screen.getByText('Body')).toBeTruthy();
      expect(screen.getByText('Weight')).toBeTruthy();
      expect(screen.getByText('72.2')).toBeTruthy();
      expect(
        screen.getByText(/−0\.6 kg since 16 Nov · weighed 18 Nov · goal 68\.0 kg/)
      ).toBeTruthy();
      // The chip and the journey line both say it
      expect(screen.getAllByText('4.2 kg to go')).toHaveLength(2);
      expect(screen.queryByText('Goal reached')).toBeNull();
    });

    it('shows Goal reached once the target is passed', async () => {
      setLogs(bodyLogs);
      (useGoals as jest.Mock).mockReturnValue({
        userGoals: { ...mockUserGoals, targetWeightKg: 75 },
      });
      const screen = await render(
        <InsightCategoryDetail category="body" initialWeekOffset={0} onClose={jest.fn()} />
      );
      expect(screen.getByText('Goal reached')).toBeTruthy();
      expect(screen.getByText('2.8 kg past your goal')).toBeTruthy();
    });

    it('shows the journey and opens the BMI screen', async () => {
      const openModal = jest.fn();
      (useOptionalOverlay as jest.Mock).mockReturnValue({ openModal });
      setLogs(bodyLogs);
      const screen = await render(
        <InsightCategoryDetail category="body" initialWeekOffset={0} onClose={jest.fn()} />
      );
      expect(screen.getByText('Journey')).toBeTruthy();
      expect(screen.getByText('80.0')).toBeTruthy();
      expect(screen.getByText('Start')).toBeTruthy();
      expect(screen.getByText('7.8 kg')).toBeTruthy();
      expect(screen.getByText('Lost')).toBeTruthy();
      expect(screen.getByText('68.0')).toBeTruthy();
      expect(screen.getByText('Goal')).toBeTruthy();
      await fireEvent.press(screen.getByTestId('bmi-summary-row'));
      expect(openModal).toHaveBeenCalledWith({ type: 'bmi' });
    });

    it('lists the weigh-in highlights for the period', async () => {
      setLogs(bodyLogs);
      const screen = await render(
        <InsightCategoryDetail category="body" initialWeekOffset={0} onClose={jest.fn()} />
      );
      expect(screen.getByText('Highlights')).toBeTruthy();
      expect(screen.getByText('Weigh-ins')).toBeTruthy();
      expect(screen.getByText('72.2 kg · 18 Nov')).toBeTruthy();
      expect(screen.getByText('72.8 kg · 16 Nov')).toBeTruthy();
      expect(screen.getByText('Change over the week')).toBeTruthy();
      expect(screen.getAllByText('−0.6 kg').length).toBeGreaterThan(0);
      expect(screen.queryByText('Last 90 days')).toBeNull();
    });

    it('falls back to the 90-day trend with fewer than two weigh-ins in the period', async () => {
      setLogs({
        '2026-11-03': { date: '2026-11-03', meals: [], activities: [], weightKg: 80 },
        '2026-11-17': { date: '2026-11-17', meals: [], activities: [], weightKg: 78 },
      });
      const screen = await render(
        <InsightCategoryDetail category="body" initialWeekOffset={0} onClose={jest.fn()} />
      );
      expect(screen.getByText('Last 90 days')).toBeTruthy();
      expect(screen.getByText('78.0')).toBeTruthy();
      expect(screen.queryByText('Lowest')).toBeNull();
    });

    it('shows an empty state with Log weight only when nothing was ever weighed', async () => {
      const openModal = jest.fn();
      (useOptionalOverlay as jest.Mock).mockReturnValue({ openModal });
      setLogs({});
      const screen = await render(
        <InsightCategoryDetail category="body" initialWeekOffset={0} onClose={jest.fn()} />
      );
      expect(screen.queryByText('Journey')).toBeNull();
      expect(screen.queryByText('Highlights')).toBeNull();
      await fireEvent.press(screen.getByLabelText('Log weight'));
      expect(openModal).toHaveBeenCalledWith({ type: 'weightTracker' });
    });

    it('keeps the page filled when the viewed week has no weigh-ins but others do', async () => {
      setLogs(bodyLogs);
      const screen = await render(
        <InsightCategoryDetail category="body" initialWeekOffset={-1} onClose={jest.fn()} />
      );
      expect(screen.getByText('72.2')).toBeTruthy();
      expect(screen.queryByLabelText('Log weight')).toBeNull();
      expect(screen.getByText('Last 90 days')).toBeTruthy();
    });
  });
});
