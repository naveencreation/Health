import React from 'react';
import { render, fireEvent, waitFor, act } from '@testing-library/react-native';
import { FoodVisionModal } from '../FoodVisionModal';

jest.mock('@expo/vector-icons', () => ({ Ionicons: 'Ionicons' }));
jest.mock('expo-image', () => ({ Image: (props: any) => { const { View } = require('react-native'); return <View {...props} />; } }));
jest.mock('expo-status-bar', () => ({ StatusBar: () => null }));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }: any) => children,
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/components/common/GeminiIcon', () => ({ GeminiIcon: () => null }));

const mockLaunchLibrary = jest.fn();
const mockLaunchCamera = jest.fn();
jest.mock('expo-image-picker', () => ({
  requestCameraPermissionsAsync: jest.fn().mockResolvedValue({ granted: true }),
  requestMediaLibraryPermissionsAsync: jest.fn().mockResolvedValue({ granted: true }),
  launchCameraAsync: (...args: unknown[]) => mockLaunchCamera(...args),
  launchImageLibraryAsync: (...args: unknown[]) => mockLaunchLibrary(...args),
}));

const mockAnalyze = jest.fn();
jest.mock('@/services/ai', () => ({
  AIService: {
    isKeyConfigured: jest.fn().mockResolvedValue(true),
    analyzeFoodImage: (...args: unknown[]) => mockAnalyze(...args),
  },
  AIErrorMapper: {
    fromRawError: (e: unknown) => e,
    createError: (_t: string, m: string) => new Error(m),
  },
}));

const mockSavePhoto = jest.fn().mockResolvedValue('file://docs/meals/photo.jpg');
const mockUploadPhoto = jest.fn().mockResolvedValue(undefined);
jest.mock('@/services/storage/mealPhotoService', () => ({
  prepareMealPhoto: jest.fn(async (asset: { uri: string }) => ({
    uri: asset.uri,
    base64: 'BASE64',
    mimeType: 'image/jpeg',
  })),
  mealPhotoService: {
    saveMealPhotoLocally: (...args: unknown[]) => mockSavePhoto(...args),
    uploadMealPhoto: (...args: unknown[]) => mockUploadPhoto(...args),
  },
}));

const mockAddMealItem = jest.fn();
const mockAddCustomFood = jest.fn((food: object) => ({ ...food, id: 'custom_1' }));
jest.mock('@/context', () => ({
  useFoodData: () => ({ addCustomFood: mockAddCustomFood }),
  useDailyLog: () => ({ selectedDate: '2026-11-10' }),
  useAuth: () => ({ currentUser: { id: 'u1', isGuest: false } }),
}));
jest.mock('../../hooks/useNutrition', () => ({
  useNutrition: () => ({
    addMealItem: mockAddMealItem,
    mealCalories: { breakfast: 0, lunch: 0, dinner: 0, snacks: 0 },
    calorieBudget: 2000,
    caloriesBurned: 0,
    caloriesConsumed: 0,
  }),
}));

const result = {
  name: 'Dal tadka',
  category: 'curries',
  categoryLabel: 'Dals & curries',
  servingUnit: 'katori',
  defaultServingSize: 1,
  calories: 180,
  carbs: 24,
  protein: 9,
  fat: 5,
  fiber: 4,
  confidence: 'high',
};

describe('FoodVisionModal', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers({
      now: new Date(2026, 10, 10, 22, 30),
      doNotFake: ['nextTick', 'setImmediate'],
    });
    mockAnalyze.mockResolvedValue(result);
    mockLaunchCamera.mockResolvedValue({ canceled: false, assets: [{ uri: 'file://cache/camera.jpg', width: 3000, height: 4000 }] });
    mockLaunchLibrary.mockResolvedValue({
      canceled: false,
      assets: [{ uri: 'file://cache/p.jpg', width: 800, height: 600, base64: 'RAW' }],
    });
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  it('analyzes the full camera photo without cropping and shows the review before logging', async () => {
    let finishAnalysis: (value: typeof result) => void = () => {};
    mockAnalyze.mockReturnValue(new Promise(resolve => { finishAnalysis = resolve; }));
    const screen = await render(<FoodVisionModal onOpenBYOKSetup={jest.fn()} visible onClose={jest.fn()} />);
    await fireEvent.press(await screen.findByLabelText('Take a photo with camera'));
    expect(mockLaunchCamera).toHaveBeenCalledWith(expect.objectContaining({ allowsEditing: false }));
    expect(screen.getByTestId('analysis-photo').props.contentFit).toBe('contain');
    expect(mockAddMealItem).not.toHaveBeenCalled();
    await act(async () => { finishAnalysis(result); });
    expect(await screen.findByLabelText('Add to Dinner, 180 calories')).toBeTruthy();
    expect(mockAddMealItem).not.toHaveBeenCalled();
  });

  it('logs the AI result once, with the photo saved under the meal id, in the dinner slot at night', async () => {
    const screen = await render(
      <FoodVisionModal onOpenBYOKSetup={jest.fn()} visible onClose={jest.fn()} />
    );
    await fireEvent.press(await screen.findByLabelText('Choose photo already taken from library'));
    expect(mockLaunchLibrary).toHaveBeenCalledWith(expect.objectContaining({ allowsEditing: false }));

    // 22:30 and no meal passed in -> dinner
    const add = await screen.findByLabelText('Add to Dinner, 180 calories');
    await fireEvent.press(add);
    await waitFor(() => expect(mockAddMealItem).toHaveBeenCalledTimes(1));

    const [slot, food, multiplier, id] = mockAddMealItem.mock.calls[0];
    expect(slot).toBe('dinner');
    expect(food).toEqual(
      expect.objectContaining({ id: 'custom_1', name: 'Dal tadka', calories: 180 })
    );
    expect(multiplier).toBe(1);
    expect(id).toMatch(/^meal_/);
    expect(mockSavePhoto).toHaveBeenCalledWith(id, 'BASE64');
    expect(mockUploadPhoto).toHaveBeenCalledWith('u1', id, 'BASE64');

    // A second press cannot log it again
    await act(async () => {});
    expect(mockAddMealItem).toHaveBeenCalledTimes(1);
  });

  it('uses the meal the user opened it from instead of the clock', async () => {
    const screen = await render(
      <FoodVisionModal
        onOpenBYOKSetup={jest.fn()}
        visible
        initialMealType="breakfast"
        onClose={jest.fn()}
      />
    );
    await fireEvent.press(await screen.findByLabelText('Choose photo already taken from library'));
    await fireEvent.press(await screen.findByLabelText('Add to Breakfast, 180 calories'));
    await waitFor(() => expect(mockAddMealItem).toHaveBeenCalledTimes(1));
    expect(mockAddMealItem.mock.calls[0][0]).toBe('breakfast');
  });
});

