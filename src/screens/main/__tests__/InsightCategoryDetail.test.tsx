import mockAsyncStorage from '@react-native-async-storage/async-storage/jest/async-storage-mock';
jest.mock('@react-native-async-storage/async-storage', () => mockAsyncStorage);

import React from 'react';
import { render } from '@testing-library/react-native';

import { InsightCategoryDetail } from '../InsightCategoryDetail';
import { useDailyLog, useGoals } from '@/context';
import { usePro } from '@/features/subscription/hooks/usePro';
import { useOptionalOverlayActions } from '@/navigation/OverlayContext';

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
  useOptionalOverlayActions: jest.fn(),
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
    (useOptionalOverlayActions as jest.Mock).mockReturnValue(null);
  });

  it.each([
    ['eating', 'nutrition-detail'],
    ['hydration', 'hydration-detail'],
    ['activity', 'movement-detail'],
    ['body', 'body-detail'],
  ] as const)('opens the %s category on its own page', async (category, testID) => {
    const screen = await render(
      <InsightCategoryDetail category={category} initialPeriodOffset={0} onClose={jest.fn()} />
    );
    expect(screen.getByTestId(testID)).toBeTruthy();
  });

  it('keeps the week offset from the Insights screen', async () => {
    const screen = await render(
      <InsightCategoryDetail category="activity" initialPeriodOffset={-1} onClose={jest.fn()} />
    );
    expect(screen.getByText('Last week')).toBeTruthy();
  });

  it.each(['eating', 'hydration', 'activity', 'body'] as const)(
    'opens %s on the month the Insights screen was showing',
    async category => {
      const screen = await render(
        <InsightCategoryDetail
          category={category}
          initialPeriodOffset={-1}
          initialTimeframe="monthly"
          onClose={jest.fn()}
        />
      );
      expect(screen.getByText('October 2026')).toBeTruthy();
    }
  );
});
