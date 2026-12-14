import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { WorkoutSession } from '../../types/training.types';
import { StrengthAnalyticsScreen } from '../StrengthAnalyticsScreen';

jest.mock('@expo/vector-icons', () => ({
  Ionicons: () => null,
}));

jest.mock('react-native-svg', () => ({
  __esModule: true,
  default: ({ children }: any) => children,
  Rect: () => null,
  Line: () => null,
  Polyline: () => null,
  Circle: () => null,
  G: ({ children }: any) => children,
}));

let mockWeightUnit: 'kg' | 'lbs' = 'kg';
let mockSessions: WorkoutSession[] = [];
let mockMuscleTarget = 10;

jest.mock('@/context', () => ({
  useGoals: () => ({ userGoals: { weightUnit: mockWeightUnit } }),
}));

jest.mock('../../hooks/useTraining', () => ({
  useTraining: () => ({
    sessions: mockSessions,
    customExercises: [],
    settings: {
      weeklyWorkoutGoal: 3,
      muscleSetTarget: mockMuscleTarget,
    },
  }),
}));

const makeRecentDate = (daysAgo: number) => {
  const d = new Date(Date.now() - daysAgo * 86400000);
  return {
    date: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')}`,
    iso: d.toISOString(),
  };
};

describe('StrengthAnalyticsScreen', () => {
  beforeEach(() => {
    mockWeightUnit = 'kg';
    mockMuscleTarget = 12;
    const d1 = makeRecentDate(2);
    const d2 = makeRecentDate(1);
    mockSessions = [
      {
        id: 'sa_1',
        date: d1.date,
        name: 'Push A',
        startedAt: d1.iso,
        endedAt: d1.iso,
        durationSec: 2700,
        totalVolumeKg: 2400,
        completedSets: 4,
        estimatedGrossKcal: 250,
        estimatedNetKcal: 200,
        overlapStepsKcal: 0,
        countedKcal: 200,
        prCount: 0,
        updatedAt: d1.iso,
        exercises: [
          {
            uid: 'e1',
            exerciseId: 'bench-press',
            name: 'Bench Press',
            primaryMuscle: 'chest',
            exerciseType: 'weight_reps',
            restSec: 120,
            sets: [
              { id: 's1', kind: 'W', weightKg: 40, reps: 10, done: true },
              { id: 's2', kind: 'N', weightKg: 80, reps: 5, done: true },
              { id: 's3', kind: 'N', weightKg: 80, reps: 5, done: true },
            ],
          },
        ],
      },
      {
        id: 'sa_2',
        date: d2.date,
        name: 'Push B',
        startedAt: d2.iso,
        endedAt: d2.iso,
        durationSec: 2700,
        totalVolumeKg: 2800,
        completedSets: 2,
        estimatedGrossKcal: 250,
        estimatedNetKcal: 200,
        overlapStepsKcal: 0,
        countedKcal: 200,
        prCount: 1,
        updatedAt: d2.iso,
        exercises: [
          {
            uid: 'e2',
            exerciseId: 'bench-press',
            name: 'Bench Press',
            primaryMuscle: 'chest',
            exerciseType: 'weight_reps',
            restSec: 120,
            sets: [{ id: 's4', kind: 'N', weightKg: 85, reps: 5, done: true }],
          },
        ],
      },
      // Older and empty: only here so there are 3 sessions, which unlocks the muscle banner
      {
        id: 'sa_3',
        date: makeRecentDate(40).date,
        name: 'Old',
        startedAt: makeRecentDate(40).iso,
        endedAt: makeRecentDate(40).iso,
        durationSec: 600,
        totalVolumeKg: 0,
        completedSets: 0,
        estimatedGrossKcal: 0,
        estimatedNetKcal: 0,
        overlapStepsKcal: 0,
        countedKcal: 0,
        prCount: 0,
        updatedAt: makeRecentDate(40).iso,
        exercises: [],
      },
    ];
  });

  it('renders KPIs, Muscle Group Distribution with configured target, under-trained banner, and Lift Trends', async () => {
    const onSelectEx = jest.fn();
    const onOpenHeatmap = jest.fn();

    const { getAllByText, getByTestId, getByText } = await render(
      <StrengthAnalyticsScreen
        onBack={jest.fn()}
        onSelectExerciseProgress={onSelectEx}
        onOpenHeatmap={onOpenHeatmap}
      />
    );

    expect(getByTestId('strength-analytics-screen')).toBeTruthy();
    expect(getByText('Total sessions')).toBeTruthy();
    // Charts draw once they know their width
    await fireEvent(getByTestId('strength-frequency-chart'), 'layout', {
      nativeEvent: { layout: { x: 0, y: 0, width: 320, height: 120 } },
    });
    expect(getAllByText('3').length).toBeGreaterThan(0);
    expect(getByText('Volume, last 3 months')).toBeTruthy();
    expect(getByText('Sessions per week')).toBeTruthy();
    await fireEvent.press(getByText('1Y'));
    expect(getByText('Volume, last year')).toBeTruthy();
    await fireEvent.press(getByText('6M'));
    expect(getByText('Volume, last 6 months')).toBeTruthy();

    // Muscle distribution uses configured muscleSetTarget = 12
    expect(getByTestId('strength-muscle-distribution')).toBeTruthy();
    expect(getByText('3/12')).toBeTruthy();

    expect(getByText('Muscles to train more (7 days)')).toBeTruthy();
    await fireEvent.press(getByText('Muscles to train more (7 days)'));
    expect(onOpenHeatmap).toHaveBeenCalled();

    expect(getByText('Bench Press')).toBeTruthy();
    expect(getByText('Best weight: 85 kg')).toBeTruthy();
    await fireEvent.press(getByText('Bench Press'));
    expect(onSelectEx).toHaveBeenCalledWith('bench-press');
  });
});
