import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { GymPassScreen } from '../GymPassScreen';
import { gymPassStore } from '../../services/trainingLocal';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaProvider: ({ children }: { children: unknown }) => children,
}));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('@/context', () => ({
  useAuth: () => ({ currentUser: null }),
  useGoals: () => ({ userGoals: { weightUnit: 'kg' } }),
}));
jest.mock('@/services/storage/progressMedia', () => ({
  pickProgressPhoto: jest.fn(),
  saveProgressImage: jest.fn(),
  deleteProgressImage: jest.fn(),
}));

describe('GymPassScreen', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    gymPassStore.resetCache();
  });

  it('shows the empty state, then saves a typed EAN-13 pass', async () => {
    const { getByTestId, getByText, findByTestId } = await render(
      <GymPassScreen onBack={jest.fn()} />
    );
    expect(getByText(/stays on your phone|Stays on your phone/i)).toBeTruthy();
    await fireEvent.press(getByTestId('add-pass'));
    await fireEvent.press(getByTestId('add-typed'));
    await fireEvent.changeText(getByTestId('pass-code'), '4006381333931');
    await fireEvent.press(getByTestId('pass-save'));
    await waitFor(() => expect(gymPassStore.get('guest').passes).toHaveLength(1));
    expect(await findByTestId('barcode')).toBeTruthy();
  });

  it('does not save an invalid code', async () => {
    const { getByTestId } = await render(<GymPassScreen onBack={jest.fn()} />);
    await fireEvent.press(getByTestId('add-pass'));
    await fireEvent.press(getByTestId('add-typed'));
    await fireEvent.changeText(getByTestId('pass-code'), '1234');
    await fireEvent.press(getByTestId('pass-save'));
    expect(gymPassStore.get('guest').passes).toHaveLength(0);
  });
});
