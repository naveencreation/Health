import React from 'react';
import { render, fireEvent, act } from '@testing-library/react-native';
import { FoodLogModal } from '../FoodLogModal';
import type { FoodItem } from '@/types';

jest.mock('@expo/vector-icons', () => ({ Ionicons: 'Ionicons' }));
jest.mock('expo-image', () => ({ Image: () => null }));
jest.mock('expo-image-picker', () => ({}));
jest.mock('expo-status-bar', () => ({ StatusBar: () => null }));
jest.mock('@/hooks/useMotionPreference', () => ({ useMotionPreference: () => false }));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }: any) => children,
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const roti: FoodItem = {
  id: 'roti',
  name: 'Roti',
  category: 'breads',
  categoryLabel: 'Breads',
  servingUnit: 'piece',
  defaultServingSize: 1,
  calories: 100,
  carbs: 20,
  protein: 3,
  fat: 1,
  fiber: 2,
};

const mockAddMealItem = jest.fn((_meal: string, food: FoodItem, qty: number) => ({
  id: `entry_${food.id}`,
  foodId: food.id,
  quantity: qty,
}));
const mockRemoveMealItem = jest.fn();
const mockAddCustomFood = jest.fn((food: Omit<FoodItem, 'id'>) => ({ ...food, id: 'custom_1' }));

jest.mock('@/context', () => ({
  useFoodData: () => ({ foodDatabase: [mockRoti], addCustomFood: mockAddCustomFood }),
  useDailyLog: () => ({ dailyLogs: {}, selectedDate: '2026-11-10' }),
}));
const mockRoti = roti;

jest.mock('../../hooks/useNutrition', () => ({
  useNutrition: () => ({
    addMealItem: mockAddMealItem,
    removeMealItem: mockRemoveMealItem,
    mealCalories: { breakfast: 0, lunch: 0, dinner: 0, snacks: 0 },
    mealsByType: { breakfast: [], lunch: [], dinner: [], snacks: [] },
    calorieBudget: 2000,
    caloriesBurned: 0,
  }),
}));

const renderModal = async (mealType: 'lunch' | 'snacks' = 'lunch') => {
  const screen = await render(<FoodLogModal visible mealType={mealType} onClose={jest.fn()} />);
  // The food list mounts once the modal has finished showing (the onShow backstop)
  await act(async () => {
    jest.advanceTimersByTime(600);
  });
  return screen;
};

describe('FoodLogModal', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  it('searches a food, scales the portion and logs it to the chosen meal', async () => {
    const screen = await renderModal('lunch');
    await fireEvent.changeText(screen.getByLabelText('Search foods'), 'rot');
    await fireEvent.press(screen.getByLabelText(/^Roti, .* 100 calories\. Opens details/));

    await fireEvent.press(screen.getByLabelText(/^Increase portion by/));
    const add = screen.getByLabelText(/^Add to Lunch, \d+ calories/);
    // one step up from 1 serving: 100 kcal grows
    expect(add.props.accessibilityLabel).not.toBe('Add to Lunch, 100 calories');
    await fireEvent.press(add);

    expect(mockAddMealItem).toHaveBeenCalledTimes(1);
    const [meal, food, qty] = mockAddMealItem.mock.calls[0];
    expect(meal).toBe('lunch');
    expect(food.id).toBe('roti');
    expect(qty).toBeGreaterThan(1);
  });

  it('quick add logs one serving and Undo removes it', async () => {
    const screen = await renderModal('lunch');
    await fireEvent.changeText(screen.getByLabelText('Search foods'), 'roti');
    await fireEvent.press(screen.getByLabelText('Quick add 1 serving of Roti'));

    expect(mockAddMealItem).toHaveBeenCalledWith('lunch', roti, 1);
    await fireEvent.press(screen.getByLabelText('Undo food log'));
    expect(mockRemoveMealItem).toHaveBeenCalledWith('entry_roti');
  });

  it('keeps a newer undo toast when an earlier dismissal is pending', async () => {
    const screen = await renderModal('lunch');
    await fireEvent.changeText(screen.getByLabelText('Search foods'), 'roti');
    await fireEvent.press(screen.getByLabelText('Quick add 1 serving of Roti'));
    await fireEvent.press(screen.getByLabelText('Undo food log'));
    await fireEvent.press(screen.getByLabelText('Quick add 1 serving of Roti'));
    await act(() => { jest.advanceTimersByTime(200); });
    expect(screen.getByLabelText('Undo food log')).toBeTruthy();
  });

  it('saves a custom food under the category chip being browsed and logs it', async () => {
    const screen = await renderModal('snacks');
    await fireEvent.press(screen.getByLabelText('Filter by Fruits & nuts'));
    await fireEvent.press(screen.getByLabelText('Create custom food'));

    await fireEvent.changeText(screen.getByLabelText('Name'), 'Besan chilla');
    await fireEvent.changeText(screen.getByLabelText('Calories per serving'), '180');
    await fireEvent.press(screen.getByLabelText('Save and add to Snacks'));

    expect(mockAddCustomFood).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Besan chilla', calories: 180, category: 'fruits' })
    );
    expect(mockAddMealItem).toHaveBeenCalledWith(
      'snacks',
      expect.objectContaining({ id: 'custom_1', name: 'Besan chilla' }),
      1
    );
  });

  it('falls back to the meal category when a smart chip (Popular) is active', async () => {
    const screen = await renderModal('snacks');
    await fireEvent.changeText(screen.getByLabelText('Search foods'), 'nothing-matches');
    await fireEvent.press(screen.getByLabelText('Create custom food'));
    await fireEvent.changeText(screen.getByLabelText('Calories per serving'), '90');
    await fireEvent.press(screen.getByLabelText('Save and add to Snacks'));

    expect(mockAddCustomFood).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'nothing-matches', category: 'snacks' })
    );
  });
});
