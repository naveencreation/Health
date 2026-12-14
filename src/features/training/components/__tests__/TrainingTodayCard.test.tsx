import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { TrainingTodayCard } from '../TrainingTodayCard';

const mockOpenModal = jest.fn();

jest.mock('@expo/vector-icons', () => ({
  Ionicons: () => null,
}));

jest.mock('@/navigation/OverlayContext', () => ({
  useOverlayActions: () => ({ openModal: mockOpenModal }),
  useBackHandler: jest.fn(),
}));

let mockSelectedDate = '2026-12-10';
jest.mock('@/context', () => ({
  useDailyLog: () => ({ selectedDate: mockSelectedDate, todayStr: '2026-12-10' }),
}));

jest.mock('../../hooks/useTraining', () => ({
  useTraining: () => ({
    sessions: [
      {
        id: 's1',
        date: '2026-12-06',
        name: 'Upper A',
        startedAt: new Date().toISOString(),
        endedAt: new Date().toISOString(),
        durationSec: 2400,
        exercises: [
          {
            uid: 'e1',
            exerciseId: 'bench',
            name: 'Bench',
            primaryMuscle: 'chest',
            sets: [{ id: 'a', kind: 'N', done: true }],
          },
        ],
        totalVolumeKg: 2500,
        completedSets: 10,
        estimatedGrossKcal: 200,
        estimatedNetKcal: 160,
        overlapStepsKcal: 0,
        countedKcal: 160,
        prCount: 0,
        updatedAt: new Date().toISOString(),
      },
    ],
    programs: [],
    activeProgram: null,
    routines: [],
    settings: { weeklyWorkoutGoal: 4 },
  }),
}));

jest.mock('../../hooks/useTrainingSession', () => ({
  useTrainingSession: () => ({
    draft: null,
    expand: jest.fn(),
    startEmptyWorkout: jest.fn(),
    startFromRoutine: jest.fn(),
    startFromTodayPlan: jest.fn(),
    startBackdatedWorkout: jest.fn(),
  }),
}));

const TEST_SAFE_METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

describe('TrainingTodayCard', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSelectedDate = '2026-12-10';
  });

  it('mirrors the hero state and opens Option B trainingHub on card press', async () => {
    const { getByText, getByTestId } = await render(
      <SafeAreaProvider initialMetrics={TEST_SAFE_METRICS}>
        <TrainingTodayCard />
      </SafeAreaProvider>
    );

    expect(getByText('GYM & TRAINING')).toBeTruthy();
    expect(getByText(/^(Push|Pull|Legs?) day\.$/)).toBeTruthy();
    expect(getByText("Today's focus · Library & routines")).toBeTruthy();
    expect(getByText('Start workout')).toBeTruthy();

    await fireEvent.press(getByText('GYM & TRAINING'));
    expect(mockOpenModal).toHaveBeenCalledWith({ type: 'trainingHub' });

    await fireEvent.press(getByTestId('today-training-quick-btn'));
    expect(getByTestId('start-workout-sheet')).toBeTruthy();
  });

  it('keeps the start button out of the card pressable (no nested buttons)', async () => {
    const { getByTestId } = await render(
      <SafeAreaProvider initialMetrics={TEST_SAFE_METRICS}>
        <TrainingTodayCard />
      </SafeAreaProvider>
    );
    let node: any = getByTestId('today-training-quick-btn').parent;
    while (node) {
      expect(String(node.props?.accessibilityLabel ?? '')).not.toMatch(/Open training/);
      node = node.parent;
    }
  });

  it('uses date-neutral copy and hides the quick button on a past date', async () => {
    mockSelectedDate = '2026-12-06';
    const { getByText, queryByTestId, queryByText } = await render(
      <SafeAreaProvider initialMetrics={TEST_SAFE_METRICS}>
        <TrainingTodayCard />
      </SafeAreaProvider>
    );
    expect(getByText('Trained · Upper A')).toBeTruthy();
    expect(queryByText(/Done for today/)).toBeNull();
    expect(queryByTestId('today-training-quick-btn')).toBeNull();
  });

  it('says no workout logged on an empty past date', async () => {
    mockSelectedDate = '2026-12-05';
    const { getByText } = await render(
      <SafeAreaProvider initialMetrics={TEST_SAFE_METRICS}>
        <TrainingTodayCard />
      </SafeAreaProvider>
    );
    expect(getByText('No workout logged')).toBeTruthy();
  });
});
