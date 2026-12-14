import React from 'react';
import { render, fireEvent, act } from '@testing-library/react-native';
import { TodayScreen } from '../TodayScreen';
import type { LoggedMealItem, MealType } from '@/types';
import { emitBarcodeAdded } from '@/features/nutrition/services/barcodeAddEvents';

const mockRemoveMealItem = jest.fn();

jest.mock('@expo/vector-icons', () => ({ Ionicons: 'Ionicons' }));
jest.mock('expo-image', () => ({ Image: 'Image' }));
jest.mock('@/features/training', () => ({
  TrainingTodayCard: () => null,
  useOptionalTrainingSession: () => null,
}));
jest.mock('@/components/common/AnimatedProgressBar', () => ({ AnimatedProgressBar: () => null }));

// The screen's own pieces: the meals and the metric grid are real, the rest are stubs
jest.mock('@/components', () => ({
  Header: () => null,
  TopDateStrip: () => null,
  TodayMetricGrid: jest.requireActual('@/components/dashboard/TodayMetricGrid').TodayMetricGrid,
}));

jest.mock('@/features/nutrition', () => ({
  HeroCalorieCard: () => null,
  MealSection: jest.requireActual('@/features/nutrition/components/MealSection').MealSection,
}));

const mockOpenModal = jest.fn();
jest.mock('@/navigation/OverlayContext', () => ({
  useOverlayActions: () => ({ openModal: mockOpenModal }),
  useOptionalOverlayState: () => null,
}));

const meal = (id: string, name: string, mealType: MealType, calories: number): LoggedMealItem => ({
  id,
  foodId: id,
  name,
  mealType,
  servingUnit: '1 serving',
  quantity: 1,
  calories,
  carbs: 10,
  protein: 5,
  fat: 2,
  fiber: 1,
  loggedAt: '2026-11-09T08:00:00.000Z',
});

const mockNutrition = {
  date: '2026-11-09',
  calorieBudget: 2000,
  caloriesBurned: 0,
  mealsByType: {
    breakfast: [meal('m1', 'Poha', 'breakfast', 250)],
    lunch: [meal('m2', 'Dal rice', 'lunch', 480)],
    dinner: [],
    snacks: [],
  },
  mealCalories: { breakfast: 250, lunch: 480, dinner: 0, snacks: 0 },
};
jest.mock('@/features/nutrition/hooks/useNutrition', () => ({
  useNutrition: () => mockNutrition,
}));
jest.mock('@/context', () => ({
  useDailyLog: () => ({
    selectedDate: '2026-11-09',
    removeMealItem: (...args: unknown[]) => mockRemoveMealItem(...args),
    updateMealQuantity: jest.fn(),
  }),
  useGoals: () => ({ userGoals: { dailyCalorieBudget: 2000 }, updateGoals: jest.fn() }),
}));
jest.mock('@/features/hydration/hooks/useHydration', () => ({
  useHydration: () => ({ currentWaterMl: 750, targetWaterMl: 2500, percentage: 30 }),
}));
jest.mock('@/features/weight/hooks/useWeight', () => ({
  useWeight: () => ({
    unit: 'kg',
    displayCurrentWeight: '72.4',
    displayTargetWeight: '68.0',
    displayDelta: '0.3',
    isLoss: true,
    isGain: false,
    progressPercent: 40,
    bmi: 23.6,
    bmiCategory: { name: 'Normal', color: '#22C55E' },
  }),
}));
jest.mock('@/features/movement/hooks/useMovement', () => ({
  useMovement: () => ({
    steps: 4836,
    stepGoal: 10000,
    barPercent: 48,
    distanceKm: '3.7',
    stepBurnKcal: 193.44,
  }),
}));

describe('TodayScreen', () => {
  beforeEach(() => jest.clearAllMocks());

  it('shows the four meal cards with the selected day meals and the metric grid', async () => {
    const screen = await render(<TodayScreen />);

    expect(screen.getByText('Daily Meals')).toBeTruthy();
    for (const title of ['Breakfast', 'Lunch', 'Dinner', 'Snacks']) {
      expect(screen.getByLabelText(`Add food to ${title}`)).toBeTruthy();
    }
    expect(screen.getByText('Poha')).toBeTruthy();
    expect(screen.getByText('Body & activity')).toBeTruthy();
    expect(screen.getByText('of 2,500 mL')).toBeTruthy();
    expect(screen.getByText('of 10,000 steps')).toBeTruthy();
  });

  it('opens the food log on the meal whose add button was pressed', async () => {
    const screen = await render(<TodayScreen />);
    await fireEvent.press(screen.getByLabelText('Add food to Lunch'));
    expect(mockOpenModal).toHaveBeenCalledWith({ type: 'foodLog', initialMeal: 'lunch' });
  });

  it('opens a logged food from the selected day', async () => {
    const screen = await render(<TodayScreen />);
    await fireEvent.press(screen.getByLabelText('View Poha details'));
    expect(mockOpenModal).toHaveBeenCalledWith({ type: 'foodDetail', itemId: 'm1', date: '2026-11-09' });
  });

  it('opens each tracker from its metric tile', async () => {
    const screen = await render(<TodayScreen />);
    await fireEvent.press(screen.getByTestId('today-tile-water'));
    await fireEvent.press(screen.getByTestId('today-tile-weight'));
    await fireEvent.press(screen.getByTestId('today-tile-bmi'));
    await fireEvent.press(screen.getByTestId('today-tile-steps'));

    expect(mockOpenModal).toHaveBeenCalledWith({ type: 'waterTracker' });
    expect(mockOpenModal).toHaveBeenCalledWith({ type: 'weightTracker' });
    expect(mockOpenModal).toHaveBeenCalledWith({ type: 'bmi' });
    expect(mockOpenModal).toHaveBeenCalledWith({ type: 'stepTracker' });
  });

  it('offers an undo for a barcode add and removes that item', async () => {
    jest.useFakeTimers();
    const screen = await render(<TodayScreen />);
    expect(screen.queryByTestId('today-added-toast')).toBeNull();

    await act(async () => {
      emitBarcodeAdded(meal('scan-1', 'Oat bar', 'snacks', 180));
    });
    // The toast waits for the scanner to finish sliding away
    expect(screen.queryByTestId('today-added-toast')).toBeNull();
    await act(async () => {
      jest.advanceTimersByTime(400);
    });
    expect(screen.getByText('Added Oat bar to Snacks')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Undo'));
    expect(mockRemoveMealItem).toHaveBeenCalledWith('scan-1');
    expect(screen.queryByTestId('today-added-toast')).toBeNull();
    jest.useRealTimers();
  });
});
