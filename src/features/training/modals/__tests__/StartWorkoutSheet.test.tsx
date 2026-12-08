import React from 'react';
import { render } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StartWorkoutSheet } from '../StartWorkoutSheet';

jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('@/navigation/OverlayContext', () => ({ useBackHandler: jest.fn() }));
jest.mock('../../hooks/useTraining', () => ({
  useTraining: () => ({
    programs: [],
    activeProgram: null,
    routines: [],
    gymProfiles: [],
    activeGym: null,
    setActiveGymId: jest.fn(),
  }),
}));
jest.mock('../../hooks/useTrainingSession', () => ({
  useTrainingSession: () => ({ draft: null, expand: jest.fn() }),
}));
jest.mock('../../hooks/useStartWorkout', () => ({
  useStartWorkout: () => ({ start: jest.fn() }),
}));

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

const sheet = (props: { visible: boolean; presetPastDate?: string }) => (
  <SafeAreaProvider initialMetrics={metrics}>
    <StartWorkoutSheet onClose={jest.fn()} {...props} />
  </SafeAreaProvider>
);

describe('StartWorkoutSheet backdate mode', () => {
  it('opens in the past-workout panel with a preset, then reopens normally without one', async () => {
    const view = await render(sheet({ visible: true, presetPastDate: '2026-12-01' }));
    expect(view.queryByTestId('backdate-panel')).toBeTruthy();

    await view.rerender(sheet({ visible: false, presetPastDate: undefined }));
    await view.rerender(sheet({ visible: true, presetPastDate: undefined }));
    expect(view.queryByTestId('backdate-panel')).toBeNull();
  });
});
