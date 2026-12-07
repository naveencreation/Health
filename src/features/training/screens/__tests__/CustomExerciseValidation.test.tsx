import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { CustomExerciseScreen } from '../CustomExerciseScreen';

jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('@/navigation/OverlayContext', () => ({ useBackHandler: jest.fn() }));
const mockError = jest.fn(() => Promise.resolve());
jest.mock('@/utils/haptics', () => ({
  haptics: { success: () => Promise.resolve(), error: () => mockError() },
}));
const mockSave = jest.fn();
jest.mock('../../hooks/useTraining', () => ({
  useTraining: () => ({
    saveCustomExercise: mockSave,
    settings: { defaultRestCompoundSec: 120, defaultRestIsolationSec: 90 },
  }),
}));

const METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

describe('CustomExerciseScreen validation', () => {
  it('explains an empty name inline, with the error haptic, and clears it on typing', async () => {
    const screen = await render(
      <SafeAreaProvider initialMetrics={METRICS}>
        <CustomExerciseScreen onBack={jest.fn()} />
      </SafeAreaProvider>
    );

    await fireEvent.press(screen.getByTestId('custom-ex-save-btn'));
    expect(screen.getByText('Enter a name for this exercise.')).toBeTruthy();
    expect(mockError).toHaveBeenCalled();
    expect(mockSave).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByTestId('custom-ex-name-input'), 'Cable fly');
    expect(screen.queryByText('Enter a name for this exercise.')).toBeNull();
  });
});
