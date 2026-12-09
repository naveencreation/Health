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
      {...props}
    />
  );

const cards = (screen: any) => screen.getAllByTestId(/^build-card-/);
const cardIds = (screen: any): string[] =>
  cards(screen).map((c: any) => c.props.testID.replace('build-card-', ''));
const openMore = async (screen: any, index: number) => {
  await fireEvent.press(screen.getAllByLabelText(/^More options for /)[index]);
};

describe('TrainBuildScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockExperience = null;
  });

  it('renders the picks as cards with the sets x reps target and a header summary', async () => {
    const screen = await renderBuild();
    expect(screen.getByText('Your workout')).toBeTruthy();
    expect(screen.getByText('Step 2 of 2')).toBeTruthy();
    expect(cards(screen)).toHaveLength(6);
    expect(screen.getAllByText('3 sets × 8–12 reps').length).toBeGreaterThan(0);
    expect(screen.getByTestId('build-summary').props.children.join('')).toBe(
      'Chest & triceps · ~60 min'
    );
    expect(screen.queryByTestId('build-search')).toBeNull();
  });

  it('picks four for a beginner', async () => {
    mockExperience = 'new';
    const screen = await renderBuild();
    expect(cards(screen)).toHaveLength(4);
  });

  it('picks six when experience is unanswered', async () => {
    const screen = await renderBuild();
    expect(cards(screen)).toHaveLength(6);
  });

  it('removes a card from its more menu', async () => {
    const screen = await renderBuild();
    const [first] = cardIds(screen);
    await openMore(screen, 0);
    await fireEvent.press(screen.getByTestId('build-action-remove'));
    expect(cardIds(screen)).toHaveLength(5);
    expect(cardIds(screen)).not.toContain(first);
  });

  it('hides Move up for the first card and Move down for the last', async () => {
    const screen = await renderBuild();
    await openMore(screen, 0);
    expect(screen.queryByTestId('build-action-up')).toBeNull();
    expect(screen.getByTestId('build-action-down')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('build-action-remove'));
    await openMore(screen, 4);
    expect(screen.queryByTestId('build-action-down')).toBeNull();
    expect(screen.getByTestId('build-action-up')).toBeTruthy();
  });

  it('moves a card down and starts with the new order', async () => {
    const screen = await renderBuild();
    const before = cardIds(screen);
    await openMore(screen, 0);
    await fireEvent.press(screen.getByTestId('build-action-down'));
    const after = cardIds(screen);
    expect(after[0]).toBe(before[1]);
    expect(after[1]).toBe(before[0]);
    await fireEvent.press(screen.getByTestId('build-start'));
    const req = mockStart.mock.calls[0][0];
    expect(req.kind).toBe('empty');
    expect(req.name).toBe('Chest & triceps');
    expect(req.initialExercises.map((e: any) => e.id)).toEqual(after);
  });

  it('swaps a card in place for another exercise of the same muscle', async () => {
    const screen = await renderBuild();
    const before = cardIds(screen);
    await openMore(screen, 1);
    await fireEvent.press(screen.getByTestId('build-action-swap'));
    const rows = screen.getAllByTestId(/^picker-row-/);
    expect(rows.length).toBeGreaterThan(0);
    const replacement = rows[0].props.testID.replace('picker-row-', '');
    await fireEvent.press(rows[0]);
    const after = cardIds(screen);
    expect(after).toHaveLength(6);
    expect(after[1]).toBe(replacement);
    expect(after.filter((_, i) => i !== 1)).toEqual(before.filter((_, i) => i !== 1));
  });

  it('adds an exercise from the picker and skips duplicates', async () => {
    const screen = await renderBuild();
    await fireEvent.press(screen.getByTestId('build-add'));
    const row = screen.getAllByTestId(/^picker-row-/)[0];
    const id = row.props.testID.replace('picker-row-', '');
    const had = cardIds(screen).includes(id);
    await fireEvent.press(row);
    expect(cardIds(screen)).toHaveLength(had ? 6 : 7);
    expect(cardIds(screen).filter(x => x === id)).toHaveLength(1);
  });

  it('shows the empty state and a disabled Start when no muscles are given', async () => {
    const screen = await renderBuild({ muscles: [] });
    expect(screen.getByText('Add exercises to build your workout')).toBeTruthy();
    expect(screen.getByTestId('build-add')).toBeTruthy();
    expect(screen.getByTestId('build-start').props.accessibilityState.disabled).toBe(true);
    await fireEvent.press(screen.getByTestId('build-start'));
    expect(mockStart).not.toHaveBeenCalled();
  });

  it('opens exercise detail from the info button without changing the picks', async () => {
    const onOpenExercise = jest.fn();
    const screen = await renderBuild({ onOpenExercise });
    const before = cardIds(screen);
    await fireEvent.press(screen.getAllByLabelText(/^How to do /)[0]);
    expect(onOpenExercise).toHaveBeenCalledTimes(1);
    expect(cardIds(screen)).toEqual(before);
  });

  it('hides the info button without onOpenExercise', async () => {
    const screen = await renderBuild();
    expect(screen.queryAllByLabelText(/^How to do /)).toHaveLength(0);
  });

  it('builds a one-exercise cardio session', async () => {
    const screen = await renderBuild({ kind: 'cardio', muscles: [] });
    expect(screen.getByText('Your cardio')).toBeTruthy();
    expect(cards(screen)).toHaveLength(1);
    expect(screen.getByTestId('build-summary').props.children.join('')).toBe('Cardio · ~25 min');
    await fireEvent.press(screen.getByTestId('build-start'));
    expect(mockStart.mock.calls[0][0].name).toBe('Cardio');
  });
});
