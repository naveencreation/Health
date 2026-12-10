import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { TrainingOnboardingScreen } from '../TrainingOnboardingScreen';
import { prefsStore } from '../../services/trainingLocal';

const mockUpdateSettings = jest.fn();
const mockSetActiveGymId = jest.fn();
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('@/context', () => ({
  useAuth: () => ({ currentUser: null }),
}));
jest.mock('../../hooks/useTraining', () => ({
  useTraining: () => ({
    settings: { weeklyWorkoutGoal: 3 },
    updateSettings: mockUpdateSettings,
    gymProfiles: [
      { id: 'gym_commercial', name: 'Big Gym', preset: 'Commercial gym' },
      { id: 'gym_home_db', name: 'Garage', preset: 'Home: dumbbells' },
      { id: 'gym_old', name: 'Old', preset: 'Custom', deleted: true },
    ],
    activeGym: { id: 'gym_commercial' },
    setActiveGymId: mockSetActiveGymId,
  }),
}));

const metrics = {
  frame: { x: 0, y: 0, width: 360, height: 800 },
  insets: { top: 24, left: 0, right: 0, bottom: 0 },
};

const renderIntro = (onDone = jest.fn()) =>
  render(
    <SafeAreaProvider initialMetrics={metrics}>
      <TrainingOnboardingScreen onDone={onDone} />
    </SafeAreaProvider>
  );

describe('TrainingOnboardingScreen', () => {
  beforeEach(() => {
    prefsStore.resetCache();
    jest.clearAllMocks();
  });

  it('renders the welcome art on step 1', async () => {
    const { getByTestId, getByText } = await renderIntro();
    expect(getByTestId('training-welcome-art', { includeHiddenElements: true })).toBeTruthy();
    expect(getByText('Your training log')).toBeTruthy();
    expect(getByText('Continue')).toBeTruthy();
  });

  it('skips and records that it was shown', async () => {
    const onDone = jest.fn();
    const { getByTestId } = await renderIntro(onDone);
    await fireEvent.press(getByTestId('onb-skip'));
    expect(onDone).toHaveBeenCalled();
    await waitFor(() => expect(prefsStore.get('guest').onboardingDone).toBe(true));
  });

  it('continues to places and back returns to the welcome step', async () => {
    const { getByTestId, getByText, queryByTestId } = await renderIntro();
    await fireEvent.press(getByTestId('onb-next'));
    expect(getByText('Where do you train?')).toBeTruthy();
    expect(queryByTestId('training-welcome-art', { includeHiddenElements: true })).toBeNull();
    await fireEvent.press(getByTestId('onb-back'));
    expect(getByTestId('training-welcome-art', { includeHiddenElements: true })).toBeTruthy();
  });

  it('lists real places by saved name and hides deleted ones', async () => {
    const { getByTestId, getByText, queryByTestId } = await renderIntro();
    await fireEvent.press(getByTestId('onb-next'));
    expect(getByText('Big Gym')).toBeTruthy();
    expect(getByText('Garage')).toBeTruthy();
    expect(queryByTestId('onb-place-gym_old')).toBeNull();
  });

  it('commits place and goal only on the final CTA', async () => {
    const onDone = jest.fn();
    const { getByTestId, getByText } = await renderIntro(onDone);
    await fireEvent.press(getByTestId('onb-next'));
    await fireEvent.press(getByTestId('onb-place-gym_home_db'));
    expect(mockSetActiveGymId).not.toHaveBeenCalled();
    await fireEvent.press(getByTestId('onb-next'));
    expect(getByText('How often will you train?')).toBeTruthy();
    await fireEvent.press(getByTestId('onb-goal-5'));
    expect(mockUpdateSettings).not.toHaveBeenCalled();
    await fireEvent.press(getByText('Go to Training'));
    expect(mockSetActiveGymId).toHaveBeenCalledWith('gym_home_db');
    expect(mockUpdateSettings).toHaveBeenCalledWith({ weeklyWorkoutGoal: 5 });
    expect(onDone).toHaveBeenCalled();
    await waitFor(() => expect(prefsStore.get('guest').onboardingDone).toBe(true));
  });

  it('skip discards the choices', async () => {
    const onDone = jest.fn();
    const { getByTestId } = await renderIntro(onDone);
    await fireEvent.press(getByTestId('onb-next'));
    await fireEvent.press(getByTestId('onb-place-gym_home_db'));
    await fireEvent.press(getByTestId('onb-skip'));
    expect(mockSetActiveGymId).not.toHaveBeenCalled();
    expect(mockUpdateSettings).not.toHaveBeenCalled();
    expect(onDone).toHaveBeenCalled();
  });
});
