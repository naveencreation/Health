import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { TrainingOnboardingScreen } from '../TrainingOnboardingScreen';
import { prefsStore } from '../../services/trainingLocal';

const mockUpdateSettings = jest.fn();
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('@/context', () => ({
  useAuth: () => ({ currentUser: null }),
  useGoals: () => ({ userGoals: { weightUnit: 'kg' }, updateGoals: jest.fn() }),
}));
jest.mock('../../hooks/useTraining', () => ({
  useTraining: () => ({
    settings: { weeklyWorkoutGoal: 3 },
    updateSettings: mockUpdateSettings,
    gymProfiles: [{ id: 'gym_commercial' }, { id: 'gym_home_db' }],
    activeGym: { id: 'gym_commercial' },
    setActiveGymId: jest.fn(),
  }),
}));

describe('TrainingOnboardingScreen', () => {
  beforeEach(() => prefsStore.resetCache());

  it('skips and records that it was shown', async () => {
    const onDone = jest.fn();
    const { getByTestId } = await render(<TrainingOnboardingScreen onDone={onDone} />);
    await fireEvent.press(getByTestId('onb-skip'));
    expect(onDone).toHaveBeenCalled();
    await waitFor(() => expect(prefsStore.get('guest').onboardingDone).toBe(true));
  });

  it('walks every step, sets the weekly goal and finishes', async () => {
    const onDone = jest.fn();
    const { getByTestId } = await render(<TrainingOnboardingScreen onDone={onDone} />);
    await fireEvent.press(getByTestId('onb-next'));
    await fireEvent.press(getByTestId('onb-next'));
    await fireEvent.press(getByTestId('onb-next'));
    await fireEvent.press(getByTestId('onb-goal-5'));
    expect(mockUpdateSettings).toHaveBeenCalledWith({ weeklyWorkoutGoal: 5 });
    await fireEvent.press(getByTestId('onb-next'));
    await fireEvent.press(getByTestId('onb-next'));
    expect(onDone).toHaveBeenCalled();
  });
});
