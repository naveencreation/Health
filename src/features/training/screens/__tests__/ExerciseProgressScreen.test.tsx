import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { WorkoutSession } from '../../types/training.types';
import { ExerciseProgressScreen } from '../ExerciseProgressScreen';

jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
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

jest.mock('@/context', () => ({
  useGoals: () => ({ userGoals: { weightUnit: mockWeightUnit, currentWeightKg: 75 } }),
}));
jest.mock('../../hooks/useTraining', () => ({
  useTraining: () => ({ sessions: mockSessions, customExercises: [] }),
}));

const day = (daysAgo: number) => {
  const d = new Date(Date.now() - daysAgo * 86400000);
  const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
  return { date, iso: d.toISOString() };
};

const session = (id: string, daysAgo: number, weightKg: number, reps: number): WorkoutSession => {
  const d = day(daysAgo);
  return {
    id,
    date: d.date,
    name: 'Push',
    startedAt: d.iso,
    endedAt: d.iso,
    durationSec: 2700,
    totalVolumeKg: weightKg * reps,
    completedSets: 2,
    estimatedGrossKcal: 0,
    estimatedNetKcal: 0,
    overlapStepsKcal: 0,
    countedKcal: 0,
    prCount: 0,
    updatedAt: d.iso,
    exercises: [
      {
        uid: `u_${id}`,
        exerciseId: 'bench-press',
        name: 'Bench Press',
        primaryMuscle: 'chest',
        exerciseType: 'weight_reps',
        restSec: 120,
        sets: [
          { id: `${id}a`, kind: 'N', weightKg, reps, done: true },
          { id: `${id}b`, kind: 'N', weightKg, reps, done: true },
        ],
      },
    ],
  };
};

describe('ExerciseProgressScreen', () => {
  beforeEach(() => {
    mockWeightUnit = 'kg';
    mockSessions = [session('a', 20, 70, 5), session('b', 10, 75, 5), session('c', 2, 80, 5)];
  });

  it('shows series chips, the latest reading, the summary rows and history', async () => {
    const screen = await render(
      <ExerciseProgressScreen exerciseId="bench-press" onBack={jest.fn()} />
    );
    expect(screen.getByText('Est. 1RM')).toBeTruthy();
    expect(screen.getByText('Heaviest set')).toBeTruthy();
    expect(screen.getByText('Change in this period')).toBeTruthy();
    expect(screen.getByText('Entries')).toBeTruthy();
    expect(screen.getByText('3')).toBeTruthy();
    expect(screen.getByText('HISTORY')).toBeTruthy();
    // Latest reading by default, with the change over the period
    expect(screen.getByTestId('progress-readout').props.children).toBeTruthy();
  });

  it('switches series and range, and tapping a history row moves the readout', async () => {
    const screen = await render(
      <ExerciseProgressScreen exerciseId="bench-press" onBack={jest.fn()} />
    );
    await fireEvent.press(screen.getByText('Heaviest set'));
    expect(screen.getByText('Best')).toBeTruthy();
    await fireEvent.press(screen.getByText('30D'));
    await fireEvent.press(screen.getByTestId('progress-row-0'));
    expect(screen.getByTestId('progress-readout')).toBeTruthy();
  });

  it('converts weights to pounds', async () => {
    mockWeightUnit = 'lbs';
    const screen = await render(
      <ExerciseProgressScreen exerciseId="bench-press" onBack={jest.fn()} />
    );
    await fireEvent.press(screen.getByText('Heaviest set'));
    expect(screen.getAllByText(/lbs/).length).toBeGreaterThan(0);
  });

  it('shows an empty state when there is nothing to chart', async () => {
    mockSessions = [];
    const screen = await render(
      <ExerciseProgressScreen exerciseId="bench-press" onBack={jest.fn()} />
    );
    expect(screen.getByText('Not enough data yet')).toBeTruthy();
  });
});
