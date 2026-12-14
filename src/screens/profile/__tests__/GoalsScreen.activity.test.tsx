import mockAsyncStorage from '@react-native-async-storage/async-storage/jest/async-storage-mock';
jest.mock('@react-native-async-storage/async-storage', () => mockAsyncStorage);
jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual('react-native-safe-area-context'),
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';

import { GoalsScreen } from '../GoalsScreen';
import { useGoals } from '@/context';
import { haptics } from '@/utils/haptics';

jest.mock('firebase/firestore', () => ({
  doc: jest.fn(() => ({})),
  setDoc: jest.fn(() => Promise.resolve()),
  getDoc: jest.fn(() => Promise.resolve({ exists: () => false })),
  collection: jest.fn(() => ({})),
  getDocs: jest.fn(() => Promise.resolve({ docs: [], empty: true })),
  deleteDoc: jest.fn(() => Promise.resolve()),
  query: jest.fn((...a: any[]) => a),
  orderBy: jest.fn(),
  limit: jest.fn(),
}));

jest.mock('@/services/firebase', () => ({
  auth: { currentUser: null },
  db: {},
}));

jest.mock('@/services/ai/storage/SecureKeyStorage', () => ({
  SecureKeyStorage: {
    restoreFromFirestore: jest.fn(() => Promise.resolve(false)),
    invalidateCache: jest.fn(),
    getApiKey: jest.fn(),
    saveApiKey: jest.fn(),
    isKeyConfigured: jest.fn().mockResolvedValue(false),
    hasApiKey: jest.fn().mockResolvedValue(false),
  },
}));

jest.mock('@expo/vector-icons', () => ({
  Ionicons: 'Ionicons',
}));

jest.mock('@/utils/haptics', () => ({
  haptics: {
    selection: jest.fn().mockResolvedValue(undefined),
    impactMedium: jest.fn().mockResolvedValue(undefined),
    impactLight: jest.fn().mockResolvedValue(undefined),
    impactHeavy: jest.fn().mockResolvedValue(undefined),
    success: jest.fn().mockResolvedValue(undefined),
    warning: jest.fn().mockResolvedValue(undefined),
    error: jest.fn().mockResolvedValue(undefined),
  },
}));

jest.mock('@/context', () => ({
  useGoals: jest.fn(),
  useDailyLog: jest.fn(() => ({
    dailyLogs: {},
    currentLog: { meals: [], waterMl: 0, steps: 0 },
  })),
}));

// Mock Reanimated
jest.mock('react-native-reanimated', () => {
  const ReactNative = require('react-native');
  return {
    __esModule: true,
    useReducedMotion: () => false,
    default: {
      View: ReactNative.View,
      ScrollView: ReactNative.ScrollView,
      Text: ReactNative.Text,
      createAnimatedComponent: (Comp: any) => Comp,
    },
    useSharedValue: (value: number) => ({ value }),
    useAnimatedStyle: (factory: () => unknown) => factory(),
    useAnimatedScrollHandler: () => () => {},
    withTiming: (value: number) => value,
    withSequence: (...values: number[]) => values[values.length - 1],
    interpolate: (_value: number, _input: number[], output: number[]) => output[1],
    Easing: {
      out: (f: any) => f,
      in: (f: any) => f,
      cubic: (t: any) => t,
    },
    runOnJS: (fn: any) => fn,
    createAnimatedComponent: (Comp: any) => Comp,
  };
});

describe('GoalsScreen activity level', () => {
  const goals = {
    name: 'Test',
    gender: 'male',
    age: 30,
    heightCm: 178,
    currentWeightKg: 75,
    targetWeightKg: 70,
    startWeightKg: 80,
    goal: 'maintain',
    activityLevel: 'sedentary',
    dailyCalorieBudget: 2000,
    targetProtein: 140,
    targetCarbs: 220,
    targetFat: 60,
    targetFiber: 30,
    stepGoal: 10000,
    waterGoalMl: 2500,
    weightUnit: 'kg',
  };
  const budgetOf = (getByLabelText: any) =>
    getByLabelText('Daily calorie budget in kilocalories').props.value;

  beforeEach(() => {
    jest.clearAllMocks();
    (useGoals as jest.Mock).mockReturnValue({ userGoals: goals, updateGoals: jest.fn() });
  });

  it('re-applies the active plan when the activity level changes', async () => {
    const { getByLabelText, queryByText } = await render(<GoalsScreen onBack={jest.fn()} />);
    await fireEvent.press(getByLabelText(/^Maintenance preset/));
    const before = Number(budgetOf(getByLabelText));

    await fireEvent.press(getByLabelText('Very active'));
    const after = Number(budgetOf(getByLabelText));
    expect(after).toBeGreaterThan(before);
    expect(queryByText(/calorie budget didn't change/)).toBeNull();
  });

  it('keeps a hand-typed budget and says so', async () => {
    const { getByLabelText, findByText } = await render(<GoalsScreen onBack={jest.fn()} />);
    await fireEvent.changeText(getByLabelText('Daily calorie budget in kilocalories'), '1777');

    await fireEvent.press(getByLabelText('Very active'));
    expect(budgetOf(getByLabelText)).toBe('1777');
    expect(
      await findByText("Your calorie budget didn't change. Tap a plan above to update it.")
    ).toBeTruthy();
  });

  it('fires a selection haptic when the activity level changes', async () => {
    const { getByLabelText } = await render(<GoalsScreen onBack={jest.fn()} />);
    await fireEvent.press(getByLabelText('Very active'));
    expect(haptics.selection).toHaveBeenCalledTimes(1);
  });

  it('shakes with a warning haptic on an invalid save, and fires success on a valid one', async () => {
    const updateGoals = jest.fn();
    (useGoals as jest.Mock).mockReturnValue({ userGoals: goals, updateGoals });
    const { getByLabelText } = await render(<GoalsScreen onBack={jest.fn()} />);
    const save = () => getByLabelText('Save nutrition and activity goals');

    await fireEvent.changeText(getByLabelText('Daily calorie budget in kilocalories'), '10');
    await fireEvent.press(save());
    expect(updateGoals).not.toHaveBeenCalled();
    expect(haptics.warning).toHaveBeenCalledTimes(1);
    expect(haptics.success).not.toHaveBeenCalled();

    await fireEvent.changeText(getByLabelText('Daily calorie budget in kilocalories'), '2000');
    await fireEvent.press(save());
    expect(updateGoals).toHaveBeenCalledTimes(1);
    expect(haptics.success).toHaveBeenCalledTimes(1);
  });
});
