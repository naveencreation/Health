import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import type { LoggedMealItem } from '@/types';
import { MealCard } from '../MealCard';

const mockUpdate = jest.fn();
const mockLight = jest.fn();
const mockWarning = jest.fn();

jest.mock('expo-image', () => ({ Image: 'Image' }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: 'Ionicons' }));
jest.mock('@/components/common/AnimatedProgressBar', () => ({ AnimatedProgressBar: () => null }));
jest.mock('@/utils/haptics', () => ({
  haptics: {
    impactLight: (...a: unknown[]) => mockLight(...a),
    warning: (...a: unknown[]) => mockWarning(...a),
    selection: jest.fn(),
  },
}));
jest.mock('@/context', () => ({
  useDailyLog: () => ({ removeMealItem: jest.fn(), updateMealQuantity: mockUpdate }),
  useGoals: () => ({ userGoals: { dailyCalorieBudget: 2000 }, updateGoals: jest.fn() }),
}));

const item = (quantity: number): LoggedMealItem => ({
  id: 'm1',
  foodId: 'f1',
  name: 'Poha',
  mealType: 'breakfast',
  servingUnit: '1 serving',
  quantity,
  calories: 250,
  carbs: 10,
  protein: 5,
  fat: 2,
  fiber: 1,
  loggedAt: '2026-11-09T08:00:00.000Z',
});

const renderCard = (quantity: number) =>
  render(
    <MealCard
      mealType="breakfast"
      title="Breakfast"
      recommendedCals={600}
      iconFallback="x"
      items={[item(quantity)]}
      onAddPress={jest.fn()}
    />
  );

describe('MealCard servings stepper', () => {
  beforeEach(() => jest.clearAllMocks());

  it('climbs 0.5 to 1 to 2 and ticks a light haptic', async () => {
    const half = await renderCard(0.5);
    await fireEvent.press(half.getByLabelText('Increase Poha quantity'));
    expect(mockUpdate).toHaveBeenLastCalledWith('m1', 1);
    expect(mockLight).toHaveBeenCalledTimes(1);
    await half.unmount();

    const one = await renderCard(1);
    await fireEvent.press(one.getByLabelText('Increase Poha quantity'));
    expect(mockUpdate).toHaveBeenLastCalledWith('m1', 2);
  });

  it('steps down by 1 to the 0.5 floor, then shakes with a warning instead of changing', async () => {
    const two = await renderCard(2);
    await fireEvent.press(two.getByLabelText('Decrease Poha quantity'));
    expect(mockUpdate).toHaveBeenLastCalledWith('m1', 1);
    await two.unmount();

    const one = await renderCard(1);
    await fireEvent.press(one.getByLabelText('Decrease Poha quantity'));
    expect(mockUpdate).toHaveBeenLastCalledWith('m1', 0.5);
    await one.unmount();

    mockUpdate.mockClear();
    const floor = await renderCard(0.5);
    await fireEvent.press(floor.getByLabelText('Decrease Poha quantity'));
    expect(mockUpdate).not.toHaveBeenCalled();
    expect(mockWarning).toHaveBeenCalledTimes(1);
  });
});
