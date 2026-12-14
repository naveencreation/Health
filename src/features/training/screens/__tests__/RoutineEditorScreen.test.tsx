import React from 'react';
import { act, fireEvent, render } from '@testing-library/react-native';
import { emulateTimingCallbacks } from '@/components/motion/testing/timingTestUtils';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { RoutineEditorScreen } from '../RoutineEditorScreen';

const mockSaveRoutine = jest.fn();
const mockActivateProgram = jest.fn();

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
    activeProgram: null,
    activateProgram: mockActivateProgram,
    settings: { bodyMapSex: 'male' },
  }),
}));

const TEST_SAFE_METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

jest.setTimeout(30000);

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
    await fireEvent.changeText(getByTestId('library-search-input'), 'barbell bench press');
    await fireEvent.press(getByTestId('library-row-bench-press'));
    await fireEvent.press(getByTestId('library-confirm-pick-btn'));
    await fireEvent.press(getByTestId('routine-ex-plan-0'));
    await fireEvent.changeText(getByTestId('routine-ex-note-0'), 'Pause 1s on chest');
    await fireEvent.press(getByTestId('routine-plan-done'));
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

    // The dialog unmounts when its exit animation finishes
    jest.useFakeTimers();
    const restoreTiming = emulateTimingCallbacks();
    try {
      await fireEvent.press(getByText('Keep editing'));
      await act(async () => {
        jest.runAllTimers();
      });
      expect(queryByText('Discard changes?')).toBeNull();
    } finally {
      restoreTiming();
      jest.useRealTimers();
    }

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
    await fireEvent.press(getByTestId('library-row-bench-press'));
    await fireEvent.press(getByTestId('library-row-incline-dumbbell-press'));
    expect(getByText('Add 2 exercises')).toBeTruthy();
    await fireEvent.press(getByTestId('library-confirm-pick-btn'));

    expect(getByText('Exercises (2)')).toBeTruthy();
    expect(getByTestId('routine-estimate').props.children).toMatch(/About \d+ min/);
  });

  it('removes an exercise with an Undo that restores it in place', async () => {
    const { getByTestId, getByText, queryByTestId } = await render(
      <SafeAreaProvider initialMetrics={TEST_SAFE_METRICS}>
        <RoutineEditorScreen initialExerciseId="bench-press" onBack={jest.fn()} />
      </SafeAreaProvider>
    );

    await fireEvent.press(getByTestId('routine-ex-remove-0'));
    expect(queryByTestId('routine-ex-plan-0')).toBeNull();
    await fireEvent.press(getByTestId('undo-toast-undo'));
    expect(getByTestId('routine-ex-plan-0')).toBeTruthy();
    expect(getByText('Exercises (1)')).toBeTruthy();
  });

  it('edits sets, reps and rest in the plan sheet and shows them on the row', async () => {
    const { getByTestId, getByLabelText, getByText } = await render(
      <SafeAreaProvider initialMetrics={TEST_SAFE_METRICS}>
        <RoutineEditorScreen initialExerciseId="bench-press" onBack={jest.fn()} />
      </SafeAreaProvider>
    );
    expect(getByText(/3 × 8-12 · Rest 2:00/)).toBeTruthy();
    await fireEvent.press(getByTestId('routine-ex-plan-0'));
    expect(getByTestId('routine-plan-sheet')).toBeTruthy();
    await fireEvent.press(getByLabelText('Increase Bench Press plan sets'));
    await fireEvent.press(getByTestId('routine-plan-done'));
    expect(getByText(/4 × 8-12/)).toBeTruthy();
  });

  it('assigns the routine to weekdays on save', async () => {
    const { getByTestId } = await render(
      <SafeAreaProvider initialMetrics={TEST_SAFE_METRICS}>
        <RoutineEditorScreen initialExerciseId="bench-press" onBack={jest.fn()} />
      </SafeAreaProvider>
    );
    await fireEvent.changeText(getByTestId('routine-name-input'), 'Push');
    await fireEvent.press(getByTestId('routine-day-1'));
    await fireEvent.press(getByTestId('routine-save-btn'));
    const saved = mockSaveRoutine.mock.calls[0][0];
    expect(mockActivateProgram).toHaveBeenCalledWith(
      expect.objectContaining({
        scheduleKind: 'weekdays',
        weekdays: [1],
        routineWeekdays: { '1': saved.id },
      })
    );
  });

  it('disables Save with a reason until there is a name and an exercise', async () => {
    const { getByTestId } = await render(
      <SafeAreaProvider initialMetrics={TEST_SAFE_METRICS}>
        <RoutineEditorScreen onBack={jest.fn()} />
      </SafeAreaProvider>
    );
    expect(getByTestId('routine-save-reason').props.children).toBe('Name your routine to save');
    expect(getByTestId('routine-save-btn').props.accessibilityState?.disabled).toBe(true);
    await fireEvent.changeText(getByTestId('routine-name-input'), 'Push Day');
    expect(getByTestId('routine-save-reason').props.children).toBe('Add an exercise to save');
  });
});
