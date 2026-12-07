import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { TrainingSettingsScreen } from '../TrainingSettingsScreen';

const mockUpdateSettings = jest.fn();
let mockWeightUnit: 'kg' | 'lbs' = 'kg';

jest.mock('@expo/vector-icons', () => ({
  Ionicons: () => null,
}));

jest.mock('@/context', () => ({
  useGoals: () => ({ userGoals: { weightUnit: mockWeightUnit } }),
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

  it('updates Option C2 addWorkoutKcalToBudget toggle and opens Gym Profiles', async () => {
    const onOpenGyms = jest.fn();
    const { getByTestId } = await render(
      <TrainingSettingsScreen onBack={jest.fn()} onOpenGymProfiles={onOpenGyms} />
    );

    await fireEvent(getByTestId('c2-addback-switch'), 'valueChange', true);
    expect(mockUpdateSettings).toHaveBeenCalledWith({ addWorkoutKcalToBudget: true });

    await fireEvent.press(getByTestId('open-gyms-btn'));
    expect(onOpenGyms).toHaveBeenCalled();
  });

  it('shows kg or lbs weight step selector based on global units and updates muscleSetTarget', async () => {
    const kgScreen = await render(<TrainingSettingsScreen onBack={jest.fn()} />);
    expect(kgScreen.getByText('1.25 kg')).toBeTruthy();
    expect(kgScreen.getByText('2.5 kg')).toBeTruthy();
    expect(kgScreen.getByText('5 kg')).toBeTruthy();
    await fireEvent.press(kgScreen.getByText('5 kg'));
    expect(mockUpdateSettings).toHaveBeenCalledWith({ weightStepKg: 5 });

    await fireEvent.press(kgScreen.getByLabelText('Increase Weekly muscle set target'));
    expect(mockUpdateSettings).toHaveBeenCalledWith({ muscleSetTarget: 11 });

    mockWeightUnit = 'lbs';
    const lbsScreen = await render(<TrainingSettingsScreen onBack={jest.fn()} />);
    expect(lbsScreen.getByText('2.5 lb')).toBeTruthy();
    expect(lbsScreen.getByText('5 lb')).toBeTruthy();
    expect(lbsScreen.getByText('10 lb')).toBeTruthy();
    await fireEvent.press(lbsScreen.getByText('10 lb'));
    expect(mockUpdateSettings).toHaveBeenCalledWith({ weightStepLb: 10 });
  });

  it('uses plain-language calorie copy and a read-only units row', async () => {
    const kg = await render(<TrainingSettingsScreen onBack={jest.fn()} />);
    expect(kg.queryByText(/Option C2/)).toBeNull();
    expect(kg.getByText('Calories')).toBeTruthy();
    expect(kg.getByText("Add workout burn to Today's budget")).toBeTruthy();
    expect(kg.getByTestId('training-units-value').props.children).toBe('kg');
    expect(kg.getByText('Change in Profile')).toBeTruthy();
    mockWeightUnit = 'lbs';
    const lb = await render(<TrainingSettingsScreen onBack={jest.fn()} />);
    expect(lb.getByTestId('training-units-value').props.children).toBe('lb');
  });
});
