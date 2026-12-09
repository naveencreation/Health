import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render } from '@testing-library/react-native';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaProvider: ({ children }: { children: unknown }) => children,
}));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('expo-keep-awake', () => ({ useKeepAwake: jest.fn() }));
jest.mock('@/context', () => ({
  useAuth: () => ({ currentUser: null }),
  useGoals: () => ({ userGoals: { weightUnit: 'kg', name: 'Asha' } }),
}));
jest.mock('../../hooks/useTraining', () => ({
  useTraining: () => ({
    customExercises: [],
    settings: { weeklyWorkoutGoal: 4 },
    updateSettings: jest.fn(),
    activeGym: { equipment: [] },
    sessions: [
      { id: 's1', date: '2026-03-02', totalVolumeKg: 1200, durationSec: 3600, exercises: [] },
    ],
  }),
}));

import { TrainingProfileScreen } from '../TrainingProfileScreen';
import { prefsStore } from '../../services/trainingLocal';

describe('TrainingProfileScreen', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    prefsStore.resetCache();
  });

  it('shows the name, totals and routes to the extras', async () => {
    const onOpenRoute = jest.fn();
    const { getByText } = await render(
      <TrainingProfileScreen onBack={jest.fn()} onOpenRoute={onOpenRoute} />
    );
    expect(getByText('Asha')).toBeTruthy();
    expect(getByText('1 workout')).toBeTruthy();
    await fireEvent.press(getByText('Journal'));
    expect(onOpenRoute).toHaveBeenCalledWith('notes');
  });

  it('opens the edit sheet', async () => {
    const { getByTestId } = await render(
      <TrainingProfileScreen onBack={jest.fn()} onOpenRoute={jest.fn()} />
    );
    await fireEvent.press(getByTestId('edit-profile'));
    expect(getByTestId('profile-age')).toBeTruthy();
  });
});
