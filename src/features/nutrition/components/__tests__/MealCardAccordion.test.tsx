import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import type { LoggedMealItem } from '@/types';
import { MealCard } from '../MealCard';

jest.mock('expo-image', () => ({ Image: 'Image' }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: 'Ionicons' }));
jest.mock('@/components/common/AnimatedProgressBar', () => ({ AnimatedProgressBar: () => null }));
jest.mock('@/context', () => ({
  useDailyLog: () => ({ removeMealItem: jest.fn(), updateMealQuantity: jest.fn() }),
  useGoals: () => ({ userGoals: { dailyCalorieBudget: 2000 }, updateGoals: jest.fn() }),
}));

const item: LoggedMealItem = {
  id: 'm1',
  foodId: 'f1',
  name: 'Poha',
  mealType: 'breakfast',
  servingUnit: '1 serving',
  quantity: 1,
  calories: 250,
  carbs: 10,
  protein: 5,
  fat: 2,
  fiber: 1,
  loggedAt: '2026-11-09T08:00:00.000Z',
};

const card = (date: string, items: LoggedMealItem[] = [item]) => (
  <MealCard
    mealType="breakfast"
    title="Breakfast"
    recommendedCals={600}
    iconFallback="x"
    items={items}
    date={date}
    onAddPress={jest.fn()}
  />
);

describe('MealCard accordion', () => {
  it('lists the items on the first frame (no measured height to wait for)', async () => {
    const screen = await render(card('2026-11-09'));
    expect(screen.getByText('Poha')).toBeTruthy();
  });

  it('collapses on tap and opens again when the selected date changes', async () => {
    const screen = await render(card('2026-11-09'));
    await fireEvent.press(screen.getByLabelText('Breakfast, collapse details'));
    expect(screen.queryByText('Poha')).toBeNull();

    // The card is no longer remounted per day: a date change reopens it in place
    await screen.rerender(card('2026-11-10'));
    expect(screen.getByText('Poha')).toBeTruthy();
    expect(screen.getByLabelText('Breakfast, collapse details')).toBeTruthy();
  });
});
