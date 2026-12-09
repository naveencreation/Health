import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { TrainBuildScreen } from '../TrainBuildScreen';

jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('react-native-svg', () => ({
  __esModule: true,
  default: ({ children }: any) => children,
  Path: () => null,
}));
jest.mock('@/context', () => ({
  useGoals: () => ({ userGoals: { weightUnit: 'kg' } }),
}));

const mockStart = jest.fn();
jest.mock('../../hooks/useStartWorkout', () => ({
  useStartWorkout: () => ({ start: mockStart }),
}));

jest.mock('../../hooks/useTraining', () => ({
  useTraining: () => ({
    sessions: [],
    customExercises: [],
    exerciseOverrides: {},
    activeGym: {
      id: 'g',
      name: 'Gym',
      equipment: ['Barbell', 'Dumbbell', 'Cable', 'Machine', 'Kettlebell', 'Bodyweight', 'Cardio'],
    },
  }),
}));

const renderBuild = (props: Partial<React.ComponentProps<typeof TrainBuildScreen>> = {}) =>
  render(
    <TrainBuildScreen
      muscles={['chest', 'triceps']}
      onBack={jest.fn()}
      onStarted={jest.fn()}
      onCreateExercise={jest.fn()}
      {...props}
    />
  );

const startLabel = (screen: any): string =>
  screen.getByTestId('build-start').props.accessibilityLabel;

describe('TrainBuildScreen', () => {
  beforeEach(() => jest.clearAllMocks());

  it('auto-picks up to six exercises and labels the start button', async () => {
    const screen = await renderBuild();
    expect(screen.getByText('SUGGESTED FOR YOU')).toBeTruthy();
    expect(screen.getByText(/We picked a session for you/)).toBeTruthy();
    expect(startLabel(screen)).toBe('Start workout with 6 exercises');
    expect(screen.getAllByText('START · 6 EXERCISES').length).toBeGreaterThan(0);
  });

  it('drops and re-adds a pick, and clears or restores with the reset button', async () => {
    const screen = await renderBuild();
    const first = screen.getAllByRole('checkbox')[0];
    expect(first.props.accessibilityState.checked).toBe(true);
    await fireEvent.press(first);
    expect(startLabel(screen)).toBe('Start workout with 5 exercises');
    await fireEvent.press(screen.getByTestId('build-reset'));
    expect(startLabel(screen)).toBe('Pick an exercise');
    await fireEvent.press(screen.getByTestId('build-reset'));
    expect(startLabel(screen)).toBe('Start workout with 6 exercises');
  });

  it('starts an empty workout carrying the picked exercises in order', async () => {
    const onStarted = jest.fn();
    const screen = await renderBuild({ onStarted });
    await fireEvent.press(screen.getByTestId('build-start'));
    expect(mockStart).toHaveBeenCalledTimes(1);
    const req = mockStart.mock.calls[0][0];
    expect(req.kind).toBe('empty');
    expect(req.name).toBe('Chest & Triceps');
    expect(req.initialExercises).toHaveLength(6);
    expect(req.onStarted).toBe(onStarted);
  });

  it('reorders picks from the Your session panel', async () => {
    const screen = await renderBuild();
    await fireEvent.press(screen.getByTestId('build-order-toggle'));
    const names = () =>
      screen
        .getAllByLabelText(/^Move .* up$/)
        .map(n => n.props.accessibilityLabel.replace(/^Move | up$/g, ''));
    const before = names();
    await fireEvent.press(screen.getByLabelText(`Move ${before[1]} up`));
    const after = names();
    expect(after[0]).toBe(before[1]);
    expect(after[1]).toBe(before[0]);
  });

  it('shows the empty search state with a create link', async () => {
    const onCreateExercise = jest.fn();
    const screen = await renderBuild({ onCreateExercise });
    await fireEvent.changeText(screen.getByTestId('build-search'), 'zzzzqq');
    expect(screen.getByText('No exercises match')).toBeTruthy();
    await fireEvent.press(screen.getByText('Create it as your own instead'));
    expect(onCreateExercise).toHaveBeenCalledWith('zzzzqq');
  });

  it('opened with no muscles it starts with nothing picked', async () => {
    const screen = await renderBuild({ muscles: [] });
    expect(startLabel(screen)).toBe('Pick an exercise');
    await fireEvent.press(screen.getByTestId('build-start'));
    expect(mockStart).not.toHaveBeenCalled();
  });
});
