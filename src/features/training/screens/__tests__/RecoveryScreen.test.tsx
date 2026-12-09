import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, waitFor } from '@testing-library/react-native';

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

import { RecoveryScreen } from '../RecoveryScreen';
import { recoveryStore } from '../../services/trainingLocal';

describe('RecoveryScreen', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    recoveryStore.resetCache();
  });

  it('logs a sauna session by hand', async () => {
    const { getByTestId } = await render(<RecoveryScreen onBack={jest.fn()} />);
    await fireEvent.press(getByTestId('kind-sauna'));
    await fireEvent.press(getByTestId('rec-log-manual'));
    await fireEvent.press(getByTestId('rec-save'));
    await waitFor(() => expect(recoveryStore.get('guest').log).toHaveLength(1));
    expect(recoveryStore.get('guest').log[0].kind).toBe('sauna');
  });

  it('opens the guided timer', async () => {
    const { getByTestId, findByTestId } = await render(<RecoveryScreen onBack={jest.fn()} />);
    await fireEvent.press(getByTestId('kind-cold'));
    await fireEvent.press(getByTestId('rec-start'));
    expect(await findByTestId('recovery-player')).toBeTruthy();
  });

  it('offers breathing without a retention pattern', async () => {
    const { getByTestId, queryByText, findByTestId } = await render(
      <RecoveryScreen onBack={jest.fn()} />
    );
    await fireEvent.press(getByTestId('kind-breath'));
    expect(await findByTestId('breathing-sheet')).toBeTruthy();
    expect(queryByText(/Retention/i)).toBeNull();
  });
});
