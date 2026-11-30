import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { HeroCalorieCard } from '../HeroCalorieCard';

const mockUseDailyLog = jest.fn();
const mockUseGoals = jest.fn();

jest.mock('@/context', () => ({
  useDailyLog: () => mockUseDailyLog(),
  useGoals: () => mockUseGoals(),
}));
jest.mock('@expo/vector-icons', () => ({ Ionicons: 'Ionicons' }));
jest.mock('@/components/common/AnimatedSvgRing', () => ({ AnimatedSvgRing: () => null }));
jest.mock('@/components/common/AnimatedProgressBar', () => ({ AnimatedProgressBar: () => null }));

describe('HeroCalorieCard', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUseGoals.mockReturnValue({
      userGoals: { dailyCalorieBudget: 2200, targetCarbs: 150, targetProtein: 120, targetFat: 60 },
    });
    mockUseDailyLog.mockReturnValue({
      totalConsumed: 1600,
      totalBurned: 400,
      remainingCalories: 600,
      totalCarbs: 110,
      totalProtein: 95,
      totalFat: 45,
    });
  });

  test('shows daily calories and macros without the weekly view', async () => {
    const { getByText, queryByLabelText, queryByText } = await render(<HeroCalorieCard />);
    expect(getByText('600')).toBeTruthy();
    expect(getByText('kcal left')).toBeTruthy();
    expect(getByText('1,600')).toBeTruthy();
    expect(getByText('400')).toBeTruthy();
    expect(getByText('Carbs')).toBeTruthy();
    expect(getByText('Protein')).toBeTruthy();
    expect(getByText('Fat')).toBeTruthy();
    expect(queryByLabelText('Show weekly trend')).toBeNull();
    expect(queryByText('Weekly Diet Journey')).toBeNull();
  });

  test('opens goal editing from the daily hero', async () => {
    const onEditGoal = jest.fn();
    const { getByLabelText } = await render(<HeroCalorieCard onEditGoal={onEditGoal} />);
    await fireEvent.press(getByLabelText('Edit calorie goal, 2,200 kcal'));
    expect(onEditGoal).toHaveBeenCalledTimes(1);
  });
});
