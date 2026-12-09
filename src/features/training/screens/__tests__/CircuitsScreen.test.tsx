import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { CircuitsScreen } from '../CircuitsScreen';
import { circuitStore } from '../../services/trainingLocal';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaProvider: ({ children }: { children: unknown }) => children,
}));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('expo-keep-awake', () => ({ useKeepAwake: jest.fn() }));
jest.mock('@/context', () => ({ useAuth: () => ({ currentUser: null }) }));

jest.mock('../../hooks/useTraining', () => ({
  useTraining: () => ({
    customExercises: [],
    settings: {},
    activeGym: { equipment: [] },
    sessions: [],
  }),
}));

describe('CircuitsScreen', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    circuitStore.resetCache();
  });

  it('shows the empty state and refuses a circuit with no exercises', async () => {
    const { getByTestId, getByText, getAllByLabelText } = await render(
      <CircuitsScreen onBack={jest.fn()} />
    );
    expect(getByText('Work and rest by the clock, round after round.')).toBeTruthy();
    await fireEvent.press(getAllByLabelText('New circuit')[0]);
    await fireEvent.press(getByTestId('circuit-save'));
    expect(getByText('Add at least one exercise')).toBeTruthy();
    expect(circuitStore.get('guest').circuits).toHaveLength(0);
  });

  it('lists a saved circuit and opens the player', async () => {
    circuitStore.update('guest', cur => ({
      ...cur,
      circuits: [
        {
          id: 'c1',
          name: 'Core',
          rounds: 2,
          roundRestSec: 30,
          steps: [{ name: 'Plank', workSec: 30, restSec: 10 }],
        },
      ],
    }));
    const { getByTestId, findByTestId } = await render(<CircuitsScreen onBack={jest.fn()} />);
    await waitFor(() => expect(getByTestId('circuit-c1')).toBeTruthy());
    await fireEvent.press(getByTestId('play-c1'));
    expect(await findByTestId('circuit-player')).toBeTruthy();
  });
});
