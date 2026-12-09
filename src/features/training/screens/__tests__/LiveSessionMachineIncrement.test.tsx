import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { LiveSessionScreen } from '../LiveSessionScreen';

let mockActiveIndex = 0;
const mockOverrides: Record<string, any> = {};
const mockSetOverride = jest.fn((id, patch) => {
  mockOverrides[id] = { ...mockOverrides[id], ...patch };
});
const mockGym = { id: 'home', name: 'Home', machineStepsKg: { 'Cable station': 2.5 } };
const mockSet = { id: 's1', kind: 'N', weightKg: 10, reps: 8, done: false };
const mockShowUndo = jest.fn();
const mockDeleteSet = jest.fn(
  (_ex: string, _id: string) => ({ set: { id: 's1' }, index: 0 }) as any
);
const mockExercise = {
  uid: 'x1',
  exerciseId: 'lat-pulldown',
  name: 'Pulldown',
  exerciseType: 'weight_reps',
  primaryMuscle: 'upper-back',
  restSec: 90,
  sets: [mockSet],
};

jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('@/context', () => ({
  useGoals: () => ({ userGoals: { currentWeightKg: 75, weightUnit: 'lbs' } }),
}));
jest.mock('../../hooks/useTraining', () => ({
  useTraining: () => ({
    sessions: [],
    customExercises: [],
    activeGym: mockGym,
    settings: {
      weightStepKg: 5,
      rpeMode: 'off',
      defaultRestCompoundSec: 120,
      defaultRestIsolationSec: 90,
    },
    exerciseOverrides: mockOverrides,
    setExerciseOverride: mockSetOverride,
  }),
}));
jest.mock('../../hooks/useTrainingSession', () => ({
  useTrainingSession: () => ({
    deleteSet: mockDeleteSet,
    draft: {
      id: 'd1',
      name: 'Workout',
      exercises: [mockExercise, { ...mockExercise, uid: 'x2', sets: [{ ...mockSet, id: 's9' }] }],
      activeExerciseIndex: mockActiveIndex,
      paused: false,
    },
    getElapsedSec: () => 0,
  }),
}));
jest.mock('../../hooks/useRestTimer', () => ({
  useRestTimer: () => ({ isRunning: false, isJustFinished: false }),
}));
jest.mock('../../data/exerciseCatalog', () => ({
  getCatalogExerciseById: () => ({ equipment: 'Cable' }),
  getExerciseCatalog: () => [],
}));
jest.mock('../../components/ExerciseStrip', () => ({ ExerciseStrip: () => null }));
jest.mock('../../components/ExerciseSessionCard', () => ({
  ExerciseSessionCard: (props: any) => {
    const { Text, Pressable } = require('react-native');
    return (
      <>
        <Text testID="progression-step">{String(props.weightStepKg)}</Text>
        <Pressable
          testID="swipe-delete"
          onPress={() => (props.onDeleteSet ? props.onDeleteSet('x1', 's1') : undefined)}
        />
        <Pressable testID="remove-warmups" onPress={props.onRemoveWarmups} />
        <Pressable testID="open-weight" onPress={() => props.onOpenKeypad('s1', 'weight')} />
      </>
    );
  },
}));
jest.mock('../../components/NumericKeypadSheet', () => ({
  NumericKeypadSheet: (props: any) => {
    const { Text } = require('react-native');
    return <Text testID="keypad-step">{String(props.stepIncrement)}</Text>;
  },
}));
jest.mock('../../components/RestDock', () => ({
  RestDock: () => null,
  RestSheet: () => null,
  formatRestClock: () => '0:00',
}));
jest.mock('@/components/common/BottomSheet', () => ({ BottomSheet: () => null }));
jest.mock('@/hooks/useUndoToast', () => ({
  useUndoToast: () => ({
    toast: null,
    show: (...a: unknown[]) => mockShowUndo(...a),
    dismiss: jest.fn(),
  }),
}));

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

describe('live machine selection', () => {
  beforeEach(() => {
    delete mockOverrides['lat-pulldown'];
    mockSetOverride.mockClear();
  });
  it('uses a selected machine for progression and converts its kg step for the lb keypad', async () => {
    const element = (
      <SafeAreaProvider initialMetrics={metrics}>
        <LiveSessionScreen />
      </SafeAreaProvider>
    );
    const view = await render(element);
    expect(view.getByTestId('progression-step').props.children).toBe('5');
    await fireEvent.press(view.getByLabelText('Cable station · 5.51 lb'));
    expect(mockSetOverride).toHaveBeenCalledWith('lat-pulldown', {
      machineByGym: { home: 'Cable station' },
    });
    await view.rerender(
      <SafeAreaProvider initialMetrics={metrics}>
        <LiveSessionScreen />
      </SafeAreaProvider>
    );
    expect(view.getByTestId('progression-step').props.children).toBe('2.5');
    await fireEvent.press(view.getByTestId('open-weight'));
    expect(view.getByTestId('keypad-step').props.children).toBe('5.51');
    await fireEvent.press(view.getByLabelText('Global step'));
    expect(mockSetOverride).toHaveBeenLastCalledWith('lat-pulldown', { machineByGym: {} });
  });

  it('swipe-delete uses the exercise captured by the card, not the one active when it commits', async () => {
    mockActiveIndex = 1; // the user switched to exercise x2 mid-animation
    mockDeleteSet.mockClear();
    const view = await render(
      <SafeAreaProvider initialMetrics={metrics}>
        <LiveSessionScreen />
      </SafeAreaProvider>
    );
    await fireEvent.press(view.getByTestId('swipe-delete'));
    expect(mockDeleteSet).toHaveBeenCalledTimes(1);
    expect(mockDeleteSet).toHaveBeenCalledWith('x1', 's1');
    mockActiveIndex = 0;
  });

  it('remove warm-ups deletes only undone warm-ups and offers undo', async () => {
    const original = mockExercise.sets;
    mockExercise.sets = [
      { id: 'w1', kind: 'W', weightKg: 20, reps: 8, done: false },
      { id: 'w2', kind: 'W', weightKg: 30, reps: 5, done: true },
      mockSet,
    ] as any;
    mockDeleteSet.mockClear();
    mockShowUndo.mockClear();
    const view = await render(
      <SafeAreaProvider initialMetrics={metrics}>
        <LiveSessionScreen />
      </SafeAreaProvider>
    );
    await fireEvent.press(view.getByTestId('remove-warmups'));
    expect(mockDeleteSet).toHaveBeenCalledTimes(1);
    expect(mockDeleteSet).toHaveBeenCalledWith('x1', 'w1');
    expect(mockShowUndo).toHaveBeenCalledWith({
      exUid: 'x1',
      entries: [{ set: { id: 's1' }, index: 0 }],
    });
    mockExercise.sets = original;
  });
});
