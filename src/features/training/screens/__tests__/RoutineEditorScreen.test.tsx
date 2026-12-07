import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { RoutineEditorScreen } from '../RoutineEditorScreen';

const mockSaveRoutine = jest.fn();

jest.mock('@expo/vector-icons', () => ({
  Ionicons: () => null,
}));

jest.mock('@/navigation/OverlayContext', () => ({
  useBackHandler: jest.fn(),
}));

jest.mock('../../hooks/useTraining', () => ({
  useTraining: () => ({
    routines: [],
    customExercises: [],
    saveRoutine: mockSaveRoutine,
    deleteRoutine: jest.fn(),
  }),
}));

const TEST_SAFE_METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

describe('RoutineEditorScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('validates and saves a custom routine with picked exercises', async () => {
    const onBack = jest.fn();
    const { getByTestId } = await render(
      <SafeAreaProvider initialMetrics={TEST_SAFE_METRICS}>
        <RoutineEditorScreen onBack={onBack} />
      </SafeAreaProvider>
    );

    await fireEvent.changeText(getByTestId('routine-name-input'), 'Push Day A');
    await fireEvent.press(getByTestId('routine-add-exercise-btn'));
    await fireEvent.changeText(getByTestId('routine-picker-search'), 'barbell bench press');
    await fireEvent.press(getByTestId('pick-ex-bench-press'));
    await fireEvent.press(getByTestId('routine-picker-confirm'));
    await fireEvent.changeText(getByTestId('routine-ex-note-0'), 'Pause 1s on chest');
    await fireEvent.press(getByTestId('routine-save-btn'));

    expect(mockSaveRoutine).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Push Day A',
        archived: false,
        exercises: [
          expect.objectContaining({
            exerciseId: 'bench-press',
            sets: 3,
            notes: 'Pause 1s on chest',
          }),
        ],
      })
    );
    expect(onBack).toHaveBeenCalled();
  });

  it('pre-populates initialExerciseId when launched without existing routines', async () => {
    const onBack = jest.fn();
    const { getByTestId } = await render(
      <SafeAreaProvider initialMetrics={TEST_SAFE_METRICS}>
        <RoutineEditorScreen initialExerciseId="bench-press" onBack={onBack} />
      </SafeAreaProvider>
    );

    await fireEvent.changeText(getByTestId('routine-name-input'), 'Bench Starter');
    await fireEvent.press(getByTestId('routine-save-btn'));

    expect(mockSaveRoutine).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Bench Starter',
        exercises: [
          expect.objectContaining({
            exerciseId: 'bench-press',
            sets: 3,
          }),
        ],
      })
    );
  });

  it('asks before discarding unsaved changes and leaves clean editors alone', async () => {
    const onBack = jest.fn();
    const { getByTestId, getByLabelText, getByText, queryByText } = await render(
      <SafeAreaProvider initialMetrics={TEST_SAFE_METRICS}>
        <RoutineEditorScreen onBack={onBack} />
      </SafeAreaProvider>
    );

    // Nothing typed yet: Back leaves immediately
    await fireEvent.press(getByLabelText('Back'));
    expect(onBack).toHaveBeenCalledTimes(1);

    await fireEvent.changeText(getByTestId('routine-name-input'), 'Draft');
    await fireEvent.press(getByLabelText('Back'));
    expect(getByText('Discard changes?')).toBeTruthy();
    expect(onBack).toHaveBeenCalledTimes(1);

    await fireEvent.press(getByText('Keep editing'));
    expect(queryByText('Discard changes?')).toBeNull();

    await fireEvent.press(getByLabelText('Back'));
    await fireEvent.press(getByText('Discard'));
    expect(onBack).toHaveBeenCalledTimes(2);
  });

  it('adds several exercises from the picker at once and shows an estimate', async () => {
    const { getByTestId, getByText } = await render(
      <SafeAreaProvider initialMetrics={TEST_SAFE_METRICS}>
        <RoutineEditorScreen onBack={jest.fn()} />
      </SafeAreaProvider>
    );

    await fireEvent.press(getByTestId('routine-add-exercise-btn'));
    await fireEvent.press(getByTestId('pick-ex-bench-press'));
    await fireEvent.press(getByTestId('pick-ex-incline-dumbbell-press'));
    expect(getByText('Add 2 exercises')).toBeTruthy();
    await fireEvent.press(getByTestId('routine-picker-confirm'));

    expect(getByText('Exercises (2/40)')).toBeTruthy();
    expect(getByTestId('routine-estimate').props.children).toMatch(/About \d+ min/);
  });

  it('removes an exercise with an Undo that restores it in place', async () => {
    const { getByTestId, getByText, queryByTestId } = await render(
      <SafeAreaProvider initialMetrics={TEST_SAFE_METRICS}>
        <RoutineEditorScreen initialExerciseId="bench-press" onBack={jest.fn()} />
      </SafeAreaProvider>
    );

    await fireEvent.press(getByTestId('routine-ex-remove-0'));
    expect(queryByTestId('routine-ex-note-0')).toBeNull();
    await fireEvent.press(getByTestId('undo-toast-undo'));
    expect(getByTestId('routine-ex-note-0')).toBeTruthy();
    expect(getByText('Exercises (1/40)')).toBeTruthy();
  });
});
