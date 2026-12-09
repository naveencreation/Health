import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StartWorkoutSheet } from '../StartWorkoutSheet';

jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('@/navigation/OverlayContext', () => ({ useBackHandler: jest.fn() }));
const mockRoutines: any[] = [];
jest.mock('../../hooks/useTraining', () => ({
  useTraining: () => ({
    programs: [],
    activeProgram: null,
    routines: mockRoutines,
    gymProfiles: [],
    activeGym: null,
    setActiveGymId: jest.fn(),
  }),
}));
jest.mock('../../hooks/useTrainingSession', () => ({
  useTrainingSession: () => ({ draft: null, expand: jest.fn() }),
}));
const mockStart = jest.fn();
jest.mock('../../hooks/useStartWorkout', () => ({
  useStartWorkout: () => ({ start: mockStart }),
}));

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

const sheet = (
  props: Partial<React.ComponentProps<typeof StartWorkoutSheet>> & { visible: boolean }
) => (
  <SafeAreaProvider initialMetrics={metrics}>
    <StartWorkoutSheet {...props} onClose={props.onClose ?? jest.fn()} />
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

describe('StartWorkoutSheet options', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockRoutines.length = 0;
  });

  it('offers one Choose exercises option that opens the focus step', async () => {
    const onPickByMuscle = jest.fn();
    const onClose = jest.fn();
    const view = await render(sheet({ visible: true, onClose, onPickByMuscle }));
    expect(view.getByText('OR START FROM')).toBeTruthy();
    expect(view.getByText('Choose exercises')).toBeTruthy();
    expect(view.queryByTestId('pick-exercises-btn')).toBeNull();
    expect(view.queryByText('Choose a focus')).toBeNull();
    await fireEvent.press(view.getByTestId('pick-by-muscle-btn'));
    expect(onPickByMuscle).toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('starts an empty workout from the small link', async () => {
    const onClose = jest.fn();
    const view = await render(sheet({ visible: true, onClose }));
    expect(view.getByText('Or start an empty workout')).toBeTruthy();
    await fireEvent.press(view.getByTestId('start-empty-btn'));
    expect(onClose).toHaveBeenCalled();
    expect(mockStart).toHaveBeenCalledWith({ kind: 'empty' });
  });

  it('lists routines with a relative last-done caption and starts one', async () => {
    mockRoutines.push({
      id: 'r1',
      name: 'Upper A',
      archived: false,
      exercises: [{ exerciseId: 'bench-press' }],
      lastDoneAt: new Date().toISOString(),
    });
    const view = await render(sheet({ visible: true }));
    expect(view.getByText('YOUR ROUTINES')).toBeTruthy();
    expect(view.getByText('1 exercises · today')).toBeTruthy();
    await fireEvent.press(view.getByLabelText('Start Upper A'));
    expect(mockStart).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'routine', routine: expect.objectContaining({ id: 'r1' }) })
    );
  });

  it('log mode swaps the title and hides the start-now options', async () => {
    const view = await render(sheet({ visible: true, presetPastDate: '2026-12-01' }));
    expect(view.getByText('Log a workout')).toBeTruthy();
    expect(view.getByText('No timer, just fill in what you did.')).toBeTruthy();
    expect(view.queryByText('YOUR ROUTINES')).toBeNull();
    expect(view.queryByTestId('pick-by-muscle-btn')).toBeNull();
  });
});
