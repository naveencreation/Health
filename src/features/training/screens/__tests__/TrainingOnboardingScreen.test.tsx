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
    gymProfiles: [{ id: 'gym_commercial' }, { id: 'gym_home_db' }],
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

  it('asks about lifting experience and saves the choice', async () => {
    const { getByTestId, getByText } = await renderIntro();
    await fireEvent.press(getByTestId('onb-next'));
    expect(getByText('How much have you lifted before?')).toBeTruthy();
    await fireEvent.press(getByTestId('onb-exp-new'));
    await waitFor(() => expect(prefsStore.get('guest').experience).toBe('new'));
    await fireEvent.press(getByTestId('onb-exp-experienced'));
    await waitFor(() => expect(prefsStore.get('guest').experience).toBe('experienced'));
  });

  it('lets Continue pass the experience step with nothing picked', async () => {
    const { getByTestId, getByText } = await renderIntro();
    await fireEvent.press(getByTestId('onb-next'));
    await fireEvent.press(getByTestId('onb-next'));
    expect(getByText('Where do you train?')).toBeTruthy();
  });

  it('continues to places and back returns to the welcome step', async () => {
    const { getByTestId, getByText, queryByTestId } = await renderIntro();
    await fireEvent.press(getByTestId('onb-next'));
    await fireEvent.press(getByTestId('onb-next'));
    expect(getByText('Where do you train?')).toBeTruthy();
    expect(queryByTestId('training-welcome-art', { includeHiddenElements: true })).toBeNull();
    await fireEvent.press(getByTestId('onb-back'));
    await fireEvent.press(getByTestId('onb-back'));
    expect(getByTestId('training-welcome-art', { includeHiddenElements: true })).toBeTruthy();
  });

  it('selects a place', async () => {
    const { getByTestId } = await renderIntro();
    await fireEvent.press(getByTestId('onb-next'));
    await fireEvent.press(getByTestId('onb-next'));
    await fireEvent.press(getByTestId('onb-place-gym_home_db'));
    expect(mockSetActiveGymId).toHaveBeenCalledWith('gym_home_db');
  });

  it('sets the weekly goal and finishes with Start training', async () => {
    const onDone = jest.fn();
    const { getByTestId, getByText } = await renderIntro(onDone);
    await fireEvent.press(getByTestId('onb-next'));
    await fireEvent.press(getByTestId('onb-next'));
    await fireEvent.press(getByTestId('onb-next'));
    expect(getByText('How often will you train?')).toBeTruthy();
    await fireEvent.press(getByTestId('onb-goal-5'));
    expect(mockUpdateSettings).toHaveBeenCalledWith({ weeklyWorkoutGoal: 5 });
    await fireEvent.press(getByText('Start training'));
    expect(onDone).toHaveBeenCalled();
    await waitFor(() => expect(prefsStore.get('guest').onboardingDone).toBe(true));
  });
});
