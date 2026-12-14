import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { FoodDetailScreen } from '../FoodDetailScreen';
import type { LoggedMealItem } from '@/types';

const mockUpdate = jest.fn();
const mockRemove = jest.fn();
const mockBack = jest.fn();
let mockSelectedDate = '2026-11-09';
let mockItem: LoggedMealItem | undefined;

jest.mock('@expo/vector-icons', () => ({ Ionicons: 'Ionicons' }));
jest.mock('expo-image', () => ({ Image: 'Image' }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/components/common/ConfirmationModal', () => {
  const { Text } = require('react-native');
  return {
    ConfirmationModal: ({ visible, onConfirm, onCancel }: any) =>
      visible ? (
        <>
          <Text onPress={onConfirm}>Confirm remove</Text>
          <Text onPress={onCancel}>Keep food</Text>
        </>
      ) : null,
  };
});
jest.mock('@/context', () => ({
  useDailyLog: () => ({
    selectedDate: mockSelectedDate,
    dailyLogs: { '2026-11-09': { meals: mockItem ? [mockItem] : [] } },
    updateMealQuantity: mockUpdate,
    removeMealItem: mockRemove,
  }),
  useFoodData: () => ({
    foodDatabase: [{ id: 'oats', calories: 180, protein: 6, carbs: 30, fat: 3, fiber: 4 }],
  }),
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockSelectedDate = '2026-11-09';
  mockItem = {
    id: 'entry-1',
    foodId: 'oats',
    name: 'Oatmeal',
    mealType: 'breakfast',
    servingUnit: 'bowl',
    quantity: 1,
    calories: 200,
    protein: 8,
    carbs: 32,
    fat: 4,
    fiber: 5,
    loggedAt: '2026-11-09T08:00:00Z',
    baseNutrition: { calories: 200, protein: 8, carbs: 32, fat: 4, fiber: 5 },
  };
});

it('previews serving changes and saves only on Done', async () => {
  const screen = await render(
    <FoodDetailScreen itemId="entry-1" date="2026-11-09" onBack={mockBack} />
  );
  await fireEvent.press(screen.getByLabelText('Increase serving'));
  expect(mockUpdate).not.toHaveBeenCalled();
  expect(screen.getByText('400')).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Save food changes'));
  expect(mockUpdate).toHaveBeenCalledWith('entry-1', 2);
  expect(mockBack).toHaveBeenCalledTimes(1);
});

it('discards a draft on back and requires confirmation to remove', async () => {
  const screen = await render(
    <FoodDetailScreen itemId="entry-1" date="2026-11-09" onBack={mockBack} />
  );
  await fireEvent.press(screen.getByLabelText('Increase serving'));
  await fireEvent.press(screen.getByLabelText('Back to today'));
  expect(mockUpdate).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByLabelText('Remove Oatmeal'));
  expect(mockRemove).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByText('Confirm remove'));
  expect(mockRemove).toHaveBeenCalledWith('entry-1');
});

it('uses catalog nutrition for legacy entries and prevents edits on another date', async () => {
  if (!mockItem) throw new Error('Missing test food');
  mockItem.baseNutrition = undefined;
  mockSelectedDate = '2026-11-08';
  const screen = await render(
    <FoodDetailScreen itemId="entry-1" date="2026-11-09" onBack={mockBack} />
  );
  expect(screen.getByText('180')).toBeTruthy();
  expect(screen.getByText('Return to the selected day to edit this food.')).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Save food changes'));
  expect(mockUpdate).not.toHaveBeenCalled();
});

it('keeps showing the removed food while the screen slides out', async () => {
  const screen = await render(
    <FoodDetailScreen itemId="entry-1" date="2026-11-09" onBack={mockBack} />
  );
  await fireEvent.press(screen.getByLabelText('Remove Oatmeal'));
  await fireEvent.press(screen.getByText('Confirm remove'));
  expect(mockRemove).toHaveBeenCalledWith('entry-1');

  // The log no longer has the item; the screen must not flip to "no longer available"
  mockItem = undefined;
  await screen.rerender(<FoodDetailScreen itemId="entry-1" date="2026-11-09" onBack={mockBack} />);
  expect(screen.queryByText('Food no longer available')).toBeNull();
  expect(screen.getByText('Oatmeal')).toBeTruthy();
});
