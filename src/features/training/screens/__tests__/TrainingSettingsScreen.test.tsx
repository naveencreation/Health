import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { TrainingSettingsScreen } from '../TrainingSettingsScreen';

const mockUpdateSettings = jest.fn();
let mockWeightUnit: 'kg' | 'lbs' = 'kg';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaProvider: ({ children }: { children: unknown }) => children,
}));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('@/context', () => ({
  useGoals: () => ({ userGoals: { weightUnit: mockWeightUnit } }),
  useAuth: () => ({ currentUser: null }),
}));
jest.mock('../../hooks/useTraining', () => ({
  useTraining: () => ({
    activeGym: { id: 'gym_1', name: 'Commercial Gym' },
    settings: {
      defaultRestCompoundSec: 120,
      defaultRestIsolationSec: 90,
      restNotificationEnabled: true,
      vibrateAtRestEnd: true,
      weightStepKg: 2.5,
      weightStepLb: 5,
      rpeMode: 'off',
      weeklyWorkoutGoal: 4,
      muscleSetTarget: 10,
      keepScreenOn: true,
      bodyMapSex: 'male',
      addWorkoutKcalToBudget: false,
    },
    updateSettings: mockUpdateSettings,
  }),
}));

describe('TrainingSettingsScreen', () => {
  beforeEach(() => {
    mockWeightUnit = 'kg';
    jest.clearAllMocks();
  });

  it('shows the categories and a read-only unit row in General', async () => {
    const { getByTestId, getByText } = await render(<TrainingSettingsScreen onBack={jest.fn()} />);
    expect(getByText('General')).toBeTruthy();
    await fireEvent.press(getByTestId('settings-cat-general'));
    expect(getByTestId('training-units-value')).toBeTruthy();
  });

  it('toggles the calorie add-back and opens places from Training', async () => {
    const onOpenGyms = jest.fn();
    const { getByTestId } = await render(
      <TrainingSettingsScreen onBack={jest.fn()} onOpenGymProfiles={onOpenGyms} />
    );
    await fireEvent.press(getByTestId('settings-cat-training'));
    await fireEvent(getByTestId('c2-addback-switch'), 'valueChange', true);
    expect(mockUpdateSettings).toHaveBeenCalledWith({ addWorkoutKcalToBudget: true });
    await fireEvent.press(getByTestId('open-gyms-btn'));
    expect(onOpenGyms).toHaveBeenCalled();
  });

  it('shows a message when search finds nothing', async () => {
    const { getByTestId } = await render(<TrainingSettingsScreen onBack={jest.fn()} />);
    await fireEvent.changeText(getByTestId('settings-search'), 'zzzzqq');
    expect(getByTestId('settings-no-results')).toBeTruthy();
  });
});
