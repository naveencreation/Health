import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { HeroStepCard } from '../HeroStepCard';

jest.mock('react-native-reanimated', () => {
  const ReactNative = require('react-native');
  return {
    __esModule: true,
    default: {
      View: ReactNative.View,
      createAnimatedComponent: (c: any) => c,
    },
    useReducedMotion: () => false,
    useSharedValue: (value: number) => ({ value }),
    useAnimatedStyle: (factory: () => unknown) => factory(),
    useAnimatedProps: (factory: () => unknown) => factory(),
    withSequence: (...args: any[]) => args[0],
    withTiming: (value: number) => value,
    withSpring: (value: number) => value,
  };
});

jest.mock('@expo/vector-icons', () => ({
  Ionicons: 'Ionicons',
}));

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn().mockResolvedValue(undefined),
  ImpactFeedbackStyle: { Light: 'light' },
}));

let mockSteps = 6000;

jest.mock('@/context', () => ({
  useDailyLog: () => ({
    selectedDate: '2026-10-02',
    dailyLogs: {
      '2026-10-02': { steps: mockSteps },
    },
  }),
  useGoals: () => ({
    userGoals: { stepGoal: 10000 },
  }),
}));

describe('HeroStepCard', () => {
  beforeEach(() => {
    mockSteps = 6000;
  });

  test('renders step count, progress percentage, and 3 micro-metrics', async () => {
    const { getByText, getAllByText } = await render(<HeroStepCard />);

    expect(getByText('DAILY STEP GOAL')).toBeTruthy();
    expect(getByText('60% of goal')).toBeTruthy();
    expect(getByText('/10,000 steps')).toBeTruthy();

    // 3 micro-metric columns; the step count itself shows once, in the gauge
    expect(getAllByText('6,000').length).toBe(1);
    expect(getByText('TIME')).toBeTruthy();
    expect(getByText('60 min')).toBeTruthy();
    expect(getByText('CALORIES')).toBeTruthy();
    expect(getByText('240 kcal')).toBeTruthy();
    expect(getByText('DISTANCE')).toBeTruthy();
    expect(getByText('4.6 km')).toBeTruthy();
  });

  test('renders goal celebration badge when goal is reached or exceeded', async () => {
    mockSteps = 11500;
    const { getByText } = await render(<HeroStepCard />);

    expect(getByText('Goal Smashed! (115%)')).toBeTruthy();
  });

  test('calls onOpenGoalModal when goal subtitle is tapped', async () => {
    const mockGoalModal = jest.fn();
    const { getByLabelText } = await render(<HeroStepCard onOpenGoalModal={mockGoalModal} />);

    fireEvent.press(getByLabelText('Daily step goal 10,000 steps, tap to edit'));
    expect(mockGoalModal).toHaveBeenCalledTimes(1);
  });

  test('tapping the athletic shoe triggers interactive feedback', async () => {
    const { getByLabelText } = await render(<HeroStepCard />);

    const shoeButton = getByLabelText('Athletic shoe. Tap for motion feedback');
    expect(shoeButton).toBeTruthy();
    fireEvent.press(shoeButton);
  });
});
