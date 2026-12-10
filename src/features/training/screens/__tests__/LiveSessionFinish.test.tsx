import React from 'react';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { LiveSessionScreen } from '../LiveSessionScreen';

const mockFinish = jest.fn();
const mockDiscard = jest.fn(async () => {});
const mockToggleSetDone = jest.fn();
const mockUpdateSet = jest.fn();
let mockSets: any[] = [];

const mockExercise = () => ({
  uid: 'x1',
  exerciseId: 'bench',
  name: 'Bench Press',
  exerciseType: 'weight_reps',
  primaryMuscle: 'chest',
  restSec: 90,
  sets: mockSets,
});

jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('@/navigation/OverlayContext', () => ({ useBackHandler: jest.fn() }));
jest.mock('@/context', () => ({
  useGoals: () => ({ userGoals: { currentWeightKg: 75, weightUnit: 'kg' } }),
}));
jest.mock('../../hooks/useTraining', () => ({
  useTraining: () => ({
    sessions: [],
    customExercises: [],
    programs: [],
    activeGym: { id: 'home', name: 'Home' },
    activeProgram: null,
    settings: {
      weightStepKg: 2.5,
      rpeMode: 'off',
      defaultRestCompoundSec: 120,
      defaultRestIsolationSec: 90,
    },
    exerciseOverrides: {},
    setExerciseOverride: jest.fn(),
  }),
}));
jest.mock('../../hooks/useTrainingSession', () => ({
  useTrainingSession: () => ({
    draft: {
      id: 'd1',
      name: 'Push',
      exercises: [mockExercise()],
      activeExerciseIndex: 0,
      paused: false,
      restEndsAtMs: null,
    },
    getElapsedSec: () => 0,
    finish: mockFinish,
    discardWorkout: mockDiscard,
    toggleSetDone: mockToggleSetDone,
    updateSet: mockUpdateSet,
    needsRecoveryPrompt: false,
    previousRoutineVolumeKg: null,
    suggestedTargets: {},
  }),
}));
jest.mock('../../data/exerciseCatalog', () => ({
  getCatalogExerciseById: () => ({ equipment: 'Barbell' }),
  getExerciseCatalog: () => [],
}));
jest.mock('../../components/ExerciseSessionCard', () => ({ ExerciseSessionCard: () => null }));
jest.mock('../../components/ExerciseStrip', () => ({ ExerciseStrip: () => null }));
jest.mock('../../components/RestDock', () => ({ RestDock: () => null, RestSheet: () => null }));

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};
const renderScreen = () =>
  render(
    <SafeAreaProvider initialMetrics={metrics}>
      <LiveSessionScreen />
    </SafeAreaProvider>
  );

const set = (id: string, done: boolean) => ({ id, kind: 'N', weightKg: 60, reps: 8, done });
/** A planned set with nothing typed in yet. */
const emptySet = (id: string) => ({ id, kind: 'N', done: false });
/** A set the user typed numbers into. */
const editedSet = (id: string) => ({ ...set(id, false), edited: true });

describe('LiveSessionScreen finish flow', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockFinish.mockResolvedValue({ status: 'saved', session: {} });
  });

  it('asks before finishing when sets are unchecked, and finishes on confirm', async () => {
    mockSets = [set('a', true), emptySet('b'), emptySet('c')];
    const view = await renderScreen();

    await fireEvent.press(view.getByTestId('live-finish-btn'));
    expect(mockFinish).not.toHaveBeenCalled();
    expect(view.getByText('Finish workout?')).toBeTruthy();
    expect(view.getByText("2 sets are not completed. They won't be saved.")).toBeTruthy();

    await fireEvent.press(view.getByText('Keep going'));
    expect(mockFinish).not.toHaveBeenCalled();

    await fireEvent.press(view.getByTestId('live-finish-btn'));
    await fireEvent.press(view.getByTestId('finish-confirm-confirm'));
    await waitFor(() => expect(mockFinish).toHaveBeenCalledTimes(1));
  });

  it('offers to mark filled but unticked sets done before finishing', async () => {
    mockSets = [set('a', true), editedSet('b'), emptySet('c')];
    const view = await renderScreen();

    await fireEvent.press(view.getByTestId('live-finish-btn'));
    expect(view.getByText('Mark filled sets done and finish')).toBeTruthy();
    expect(view.getByText('Finish without them')).toBeTruthy();
    expect(view.getByText('Keep going')).toBeTruthy();

    await fireEvent.press(view.getByTestId('finish-confirm-extra'));
    await waitFor(() => expect(mockFinish).toHaveBeenCalledTimes(1));
    expect(mockUpdateSet).not.toHaveBeenCalled();

    await fireEvent.press(view.getByTestId('live-finish-btn'));
    await fireEvent.press(view.getByTestId('finish-confirm-confirm'));
    expect(mockUpdateSet).toHaveBeenCalledTimes(1);
    expect(mockUpdateSet).toHaveBeenCalledWith(
      'x1',
      'b',
      expect.objectContaining({ done: true, weightKg: 60, reps: 8 })
    );
    await waitFor(() => expect(mockFinish).toHaveBeenCalledTimes(2));
  });

  it('does not offer to log carried-over defaults the user never edited', async () => {
    // set('b', false) has weight/reps but no `edited` flag: a copy of the previous set
    mockSets = [set('a', true), set('b', false)];
    const view = await renderScreen();
    await fireEvent.press(view.getByTestId('live-finish-btn'));
    expect(view.queryByText('Mark filled sets done and finish')).toBeNull();
    expect(view.getByText('Finish workout?')).toBeTruthy();
  });

  it('finishes straight away when every set is done', async () => {
    mockSets = [set('a', true), set('b', true)];
    const view = await renderScreen();
    await fireEvent.press(view.getByTestId('live-finish-btn'));
    await waitFor(() => expect(mockFinish).toHaveBeenCalledTimes(1));
  });

  it('offers to discard when finish reports nothing completed', async () => {
    mockSets = [emptySet('a')];
    mockFinish.mockResolvedValue({ status: 'empty' });
    const view = await renderScreen();

    await fireEvent.press(view.getByTestId('live-finish-btn'));
    await waitFor(() => expect(view.getByText('Nothing to save yet')).toBeTruthy());

    await act(async () => {
      await fireEvent.press(view.getByTestId('empty-finish-confirm-confirm'));
    });
    expect(mockDiscard).toHaveBeenCalledTimes(1);
  });

  it('keeps the primary button in the sticky bar and completes the next set', async () => {
    mockSets = [set('a', true), emptySet('b')];
    const view = await renderScreen();
    expect(view.getByText('Set done')).toBeTruthy();
    expect(view.getByLabelText('Complete set 2')).toBeTruthy();
    await fireEvent.press(view.getByTestId('complete-next-set-btn'));
    expect(mockToggleSetDone).toHaveBeenCalledWith('x1', 'b');
  });
});
