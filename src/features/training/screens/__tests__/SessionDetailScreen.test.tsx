import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { SessionDetailScreen } from '../SessionDetailScreen';

const mockDelete = jest.fn();
const mockSave = jest.fn();

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 44, bottom: 34, left: 0, right: 0 }),
  SafeAreaProvider: ({ children }: any) => children,
  SafeAreaView: ({ children }: any) => children,
}));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('@/context', () => ({
  useGoals: () => ({ userGoals: { weightUnit: 'kg', currentWeightKg: 80 } }),
  useDailyLog: () => ({ dailyLogs: mockDailyLogs }),
}));
let mockDailyLogs: Record<string, any> = {};
jest.mock('@/services/domain/trainingMath', () => {
  const actual = jest.requireActual('@/services/domain/trainingMath');
  return { ...actual, estimateWorkoutCalories: jest.fn(actual.estimateWorkoutCalories) };
});
jest.mock('../../hooks/useStartWorkout', () => ({ useStartWorkout: () => ({ start: jest.fn() }) }));
jest.mock('../../components/KcalExplainerSheet', () => ({ KcalExplainerSheet: () => null }));

const session = {
  id: 's1',
  date: '2026-12-04',
  name: 'Upper Push',
  startedAt: '2026-12-04T10:00:00.000Z',
  endedAt: '2026-12-04T10:52:00.000Z',
  durationSec: 3120,
  totalVolumeKg: 10500,
  completedSets: 3,
  estimatedGrossKcal: 300,
  estimatedNetKcal: 210,
  overlapStepsKcal: 0,
  countedKcal: 210,
  prCount: 1,
  prRecords: [
    {
      kind: 'weight',
      exerciseId: 'bench',
      exerciseName: 'Bench',
      setId: 'n1',
      weightKg: 80,
      reps: 8,
      value: 80,
    },
  ],
  updatedAt: '2026-12-04T10:52:00.000Z',
  exercises: [
    {
      uid: 'e1',
      exerciseId: 'bench',
      name: 'Bench Press',
      primaryMuscle: 'chest',
      exerciseType: 'weight_reps',
      restSec: 90,
      sets: [
        { id: 'w1', kind: 'W', weightKg: 40, reps: 10, done: true },
        { id: 'n1', kind: 'N', weightKg: 80, reps: 8, done: true },
        { id: 'd1', kind: 'D', weightKg: 60, reps: 8, done: true },
      ],
    },
  ],
};

jest.mock('../../hooks/useTraining', () => ({
  useTraining: () => ({
    sessions: [session],
    customExercises: [],
    settings: { addWorkoutKcalToBudget: false },
    saveSession: mockSave,
    deleteSession: mockDelete,
  }),
}));

describe('SessionDetailScreen', () => {
  beforeEach(() => jest.clearAllMocks());

  it('asks for confirmation before deleting and only deletes on confirm', async () => {
    const onBack = jest.fn();
    const view = await render(<SessionDetailScreen sessionId="s1" onBack={onBack} />);
    await fireEvent.press(view.getByTestId('session-delete-btn'));
    expect(mockDelete).not.toHaveBeenCalled();
    expect(view.getByText('Delete this workout?')).toBeTruthy();

    await fireEvent.press(view.getByText('Cancel'));
    expect(mockDelete).not.toHaveBeenCalled();

    await fireEvent.press(view.getByTestId('session-delete-btn'));
    await fireEvent.press(view.getAllByText('Delete workout').slice(-1)[0]);
    expect(mockDelete).toHaveBeenCalledWith('s1');
    expect(onBack).toHaveBeenCalled();
  });

  it('shows set-kind and PR badges and formatted summary values', async () => {
    const view = await render(<SessionDetailScreen sessionId="s1" onBack={jest.fn()} />);
    expect(view.getByText('Warm-up')).toBeTruthy();
    expect(view.getByText('Drop set')).toBeTruthy();
    expect(view.getByLabelText('Personal record')).toBeTruthy();
    expect(view.getByText('Fri 4 Dec · 52 min')).toBeTruthy();
    expect(view.getByText('10.5 t')).toBeTruthy();
  });

  it('shows the tiles, PR banner and the fix-a-set hint', async () => {
    const view = await render(<SessionDetailScreen sessionId="s1" onBack={jest.fn()} />);
    ['EXERCISES', 'SETS', 'VOLUME', 'TIME'].forEach(l => expect(view.getByText(l)).toBeTruthy());
    expect(view.getByText(/1 personal record in this/)).toBeTruthy();
    expect(view.getByText('Tap an exercise to fix its sets.')).toBeTruthy();
  });

  it('tapping an exercise opens the set editor', async () => {
    const view = await render(<SessionDetailScreen sessionId="s1" onBack={jest.fn()} />);
    await fireEvent.press(view.getByTestId('session-ex-e1'));
    expect(view.getByTestId('session-cancel-edit-btn')).toBeTruthy();
  });

  it('keeps Delete out of the edit controls while editing', async () => {
    const view = await render(<SessionDetailScreen sessionId="s1" onBack={jest.fn()} />);
    await fireEvent.press(view.getByTestId('session-edit-save-btn'));
    expect(view.queryByTestId('session-delete-btn')).toBeNull();
    expect(view.getByTestId('session-cancel-edit-btn')).toBeTruthy();
  });

  it('recomputes kcal with step entries from both the start and end date', async () => {
    const { estimateWorkoutCalories } = jest.requireMock('@/services/domain/trainingMath');
    const start = new Date(2026, 11, 4, 23, 30);
    const end = new Date(2026, 11, 5, 0, 15);
    Object.assign(session, {
      startedAt: start.toISOString(),
      endedAt: end.toISOString(),
      date: '2026-12-04',
    });
    const a = { id: 'a', steps: 100 };
    const b = { id: 'b', steps: 200 };
    mockDailyLogs = { '2026-12-04': { stepEntries: [a] }, '2026-12-05': { stepEntries: [b] } };
    try {
      const view = await render(<SessionDetailScreen sessionId="s1" onBack={jest.fn()} />);
      await fireEvent.press(view.getByTestId('session-edit-save-btn'));
      await fireEvent.press(view.getByTestId('session-edit-save-btn'));
      const last = estimateWorkoutCalories.mock.calls.at(-1)[0];
      expect(last.stepEntries).toEqual([a, b]);
    } finally {
      mockDailyLogs = {};
    }
  });
});
