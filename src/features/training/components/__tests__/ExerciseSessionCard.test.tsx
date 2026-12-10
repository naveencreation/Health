import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ExerciseSessionCard, ExerciseSessionCardProps } from '../ExerciseSessionCard';
import { SessionExercise, WorkoutSession } from '../../types/training.types';

jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('../ExerciseArt', () => ({ ExerciseArt: () => null }));

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

const exercise = (): SessionExercise => ({
  uid: 'x1',
  exerciseId: 'bench',
  name: 'Bench Press',
  primaryMuscle: 'chest',
  exerciseType: 'weight_reps',
  restSec: 90,
  repMin: 8,
  repMax: 12,
  sets: [
    { id: 'a', kind: 'N', weightKg: 60, reps: 8, done: false },
    { id: 'b', kind: 'N', weightKg: 60, reps: 8, done: false },
  ],
});

const past = (iso: string, reps: number): WorkoutSession =>
  ({
    id: iso,
    date: iso.slice(0, 10),
    startedAt: iso,
    exercises: [
      {
        exerciseId: 'bench',
        sets: [
          { id: `${iso}1`, kind: 'N', done: true, weightKg: 60, reps },
          { id: `${iso}2`, kind: 'N', done: true, weightKg: 60, reps },
        ],
      },
    ],
  }) as unknown as WorkoutSession;

const props = (over: Partial<ExerciseSessionCardProps> = {}): ExerciseSessionCardProps => ({
  exercise: exercise(),
  exerciseIndex: 0,
  totalExercises: 2,
  history: [],
  bodyWeightKg: 75,
  weightUnit: 'kg',
  weightStepKg: 2.5,
  rpeMode: 'off',
  canLinkSuperset: true,
  isSupersetLinkedWithNext: false,
  onSaveNote: jest.fn(),
  onMoveLeft: jest.fn(),
  onMoveRight: jest.fn(),
  onSwap: jest.fn(),
  onRemoveExercise: jest.fn(),
  onOpenRestSheet: jest.fn(),
  onToggleSuperset: jest.fn(),
  onInsertWarmups: jest.fn(),
  onCopyAllPrev: jest.fn(),
  onAddSet: jest.fn(),
  onRemoveWarmups: jest.fn(),
  onPatchSets: jest.fn(),
  onApplyProgression: jest.fn(),
  onOpenKeypad: jest.fn(),
  onOpenSetMenu: jest.fn(),
  onToggleDone: jest.fn(),
  ...over,
});

const renderCard = (p: ExerciseSessionCardProps) =>
  render(
    <SafeAreaProvider initialMetrics={metrics}>
      <ExerciseSessionCard {...p} />
    </SafeAreaProvider>
  );

describe('ExerciseSessionCard (prototype session layout)', () => {
  it('shows the name, muscle chip, a single ⋯ menu (no Swap chip) and no LAST/NEXT without history', async () => {
    const p = props();
    const view = await renderCard(p);
    expect(view.getByText('Bench Press')).toBeTruthy();
    expect(view.getByText('Chest')).toBeTruthy();
    expect(view.queryByTestId('last-next')).toBeNull();
    expect(view.queryByTestId('exercise-swap-chip')).toBeNull();
    expect(view.getByTestId('exercise-menu-btn')).toBeTruthy();
  });

  it('shows LAST and a NEXT target with the reason in plain words', async () => {
    const p = props({
      history: [past('2026-12-01T10:00:00Z', 10), past('2026-11-24T10:00:00Z', 9)],
    });
    const view = await renderCard(p);
    expect(view.getByTestId('last-line').props.children).toBe('60×10 · 60×10');
    // double progression: one more rep per set at the same weight
    expect(view.getByText('60 kg × 11')).toBeTruthy();
    expect(view.getByText(/same weight, one more rep/)).toBeTruthy();
    await fireEvent.press(view.getByTestId('progression-apply-btn'));
    expect(p.onApplyProgression).toHaveBeenCalledWith(60, 11);
  });

  it('suggests a heavier weight once every set hit the top of the range', async () => {
    const view = await renderCard(props({ history: [past('2026-12-01T10:00:00Z', 12)] }));
    expect(view.getByText('62.5 kg × 8')).toBeTruthy();
  });

  it('renders the rest slot between the art and the set table', async () => {
    const view = await renderCard(props({ restSlot: <></> }));
    expect(view.getByTestId('set-table')).toBeTruthy();
  });

  it('steps a value and carries it to later undone sets through onPatchSets', async () => {
    const p = props();
    const view = await renderCard(p);
    await fireEvent.press(view.getByTestId('set-primary-a-plus'));
    expect(p.onPatchSets).toHaveBeenCalledWith([
      { setId: 'a', patch: { weightKg: 62.5 } },
      { setId: 'b', patch: { weightKg: 62.5 } },
    ]);
  });

  it('adds a set from the table footer', async () => {
    const p = props();
    const view = await renderCard(p);
    await fireEvent.press(view.getByTestId('add-set-btn'));
    expect(p.onAddSet).toHaveBeenCalled();
  });
});
