import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { TrainBuildScreen } from '../TrainBuildScreen';

jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual('react-native-safe-area-context'),
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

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

let mockExperience: string | null = null;
jest.mock('../../hooks/useLocalStore', () => ({
  useLocalStore: () => ({ data: { experience: mockExperience }, update: jest.fn() }),
}));

const mockSessions: any[] = [];
jest.mock('../../hooks/useTraining', () => ({
  useTraining: () => ({
    sessions: mockSessions,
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
  beforeEach(() => {
    jest.clearAllMocks();
    mockExperience = null;
  });

  it('auto-picks up to six exercises and labels the start button', async () => {
    const screen = await renderBuild();
    expect(screen.getByText('Suggested for you')).toBeTruthy();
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

  describe('beginner mode', () => {
    beforeEach(() => {
      mockExperience = 'new';
    });

    it('suggests four, hides the rest behind Show more exercises, and reveals them', async () => {
      const screen = await renderBuild();
      expect(startLabel(screen)).toBe('Start workout with 4 exercises');
      expect(screen.getAllByRole('checkbox')).toHaveLength(4);
      expect(screen.queryByText('More options')).toBeNull();
      await fireEvent.press(screen.getByTestId('build-show-more'));
      expect(screen.getAllByRole('checkbox').length).toBeGreaterThan(4);
      expect(screen.queryByTestId('build-show-more')).toBeNull();
      expect(screen.getByText('More options')).toBeTruthy();
    });

    it('shows everything while searching', async () => {
      const screen = await renderBuild();
      await fireEvent.changeText(screen.getByTestId('build-search'), 'press');
      expect(screen.getByText('Results')).toBeTruthy();
      expect(screen.queryByTestId('build-show-more')).toBeNull();
    });
  });

  it('keeps the full list and six picks when experience is unanswered', async () => {
    const screen = await renderBuild();
    expect(screen.queryByTestId('build-show-more')).toBeNull();
    expect(screen.getByText('More options')).toBeTruthy();
  });

  it('opens exercise detail from the info button without toggling the pick', async () => {
    const onOpenExercise = jest.fn();
    const screen = await renderBuild({ onOpenExercise });
    const firstRow = screen.getAllByRole('checkbox')[0];
    const before = firstRow.props.accessibilityState.checked;
    const info = screen.getAllByLabelText(/^How to do /)[0];
    await fireEvent.press(info);
    expect(onOpenExercise).toHaveBeenCalledTimes(1);
    expect(startLabel(screen)).toBe('Start workout with 6 exercises');
    expect(screen.getAllByRole('checkbox')[0].props.accessibilityState.checked).toBe(before);
  });

  it('hides the info button without onOpenExercise', async () => {
    const screen = await renderBuild();
    expect(screen.queryAllByLabelText(/^How to do /)).toHaveLength(0);
  });

  it('shows the session summary above the start button', async () => {
    const screen = await renderBuild();
    expect(screen.getByTestId('build-summary').props.children).toBe('6 exercises · ~60 min');
    await fireEvent.press(screen.getByTestId('build-reset'));
    expect(screen.queryByTestId('build-summary')).toBeNull();
  });
});
