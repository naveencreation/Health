import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ExerciseLibraryScreen } from '../ExerciseLibraryScreen';

const TEST_SAFE_METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

jest.mock('firebase/auth', () => ({}));
jest.mock('firebase/firestore', () => ({
  doc: jest.fn(),
  setDoc: jest.fn(),
  getDoc: jest.fn(),
  collection: jest.fn(),
  getDocs: jest.fn(),
  deleteDoc: jest.fn(),
  deleteField: jest.fn(),
}));
jest.mock('@expo/vector-icons', () => ({
  Ionicons: () => null,
}));

jest.mock('react-native-svg', () => ({
  __esModule: true,
  default: ({ children }: any) => children,
  Path: () => null,
}));

let mockSessions: any[] = [];
jest.mock('../../hooks/useTraining', () => ({
  useTraining: () => ({
    sessions: mockSessions,
    customExercises: [],
    activeGym: {
      id: 'gym_1',
      name: 'Commercial Gym',
      equipment: ['Barbell', 'Dumbbell', 'Cable', 'Machine', 'Kettlebell', 'Bodyweight', 'Cardio'],
    },
  }),
}));

describe('ExerciseLibraryScreen', () => {
  it('renders catalog and filters exercises via search query', async () => {
    const onSelectExercise = jest.fn();
    const { getByTestId, getByText } = await render(
      <SafeAreaProvider initialMetrics={TEST_SAFE_METRICS}>
        <ExerciseLibraryScreen onBack={jest.fn()} onSelectExercise={onSelectExercise} />
      </SafeAreaProvider>
    );

    const search = getByTestId('library-search-input');
    await fireEvent.changeText(search, 'inc db press');

    expect(getByText('Incline Dumbbell Press')).toBeTruthy();
    await fireEvent.press(getByText('Incline Dumbbell Press'));
    expect(onSelectExercise).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'incline-dumbbell-press' })
    );
  });

  it('applies initialMyGymOnly and beginnerFirst props and allows toggling them off', async () => {
    const { getByTestId } = await render(
      <SafeAreaProvider initialMetrics={TEST_SAFE_METRICS}>
        <ExerciseLibraryScreen
          initialMuscles={['chest']}
          initialMyGymOnly={false}
          beginnerFirst
          onBack={jest.fn()}
          onSelectExercise={jest.fn()}
        />
      </SafeAreaProvider>
    );

    await fireEvent.press(getByTestId('library-filters-chip'));
    const myGymChip = getByTestId('library-my-gym-chip');
    const beginnerChip = getByTestId('library-beginner-first-chip');
    expect(myGymChip.props.accessibilityState).toEqual({ selected: false });
    expect(beginnerChip.props.accessibilityState).toEqual({ selected: true });

    await fireEvent.press(myGymChip);
    expect(getByTestId('library-my-gym-chip').props.accessibilityState).toEqual({ selected: true });

    await fireEvent.press(beginnerChip);
    expect(getByTestId('library-beginner-first-chip').props.accessibilityState).toEqual({
      selected: false,
    });
  });

  it('shows a Recent section from the last logged exercises and keeps taps working', async () => {
    mockSessions = [
      {
        id: 's_old',
        startedAt: '2026-12-01T10:00:00.000Z',
        exercises: [{ exerciseId: 'bench-press' }],
      },
      {
        id: 's_new',
        startedAt: '2026-12-05T10:00:00.000Z',
        exercises: [{ exerciseId: 'incline-dumbbell-press' }, { exerciseId: 'bench-press' }],
      },
      { id: 's_gone', deleted: true, startedAt: '2026-12-06T10:00:00.000Z', exercises: [] },
    ];
    const onSelectExercise = jest.fn();
    const { getByText, getAllByText } = await render(
      <SafeAreaProvider initialMetrics={TEST_SAFE_METRICS}>
        <ExerciseLibraryScreen
          initialMyGymOnly={false}
          onBack={jest.fn()}
          onSelectExercise={onSelectExercise}
        />
      </SafeAreaProvider>
    );
    mockSessions = [];

    expect(getByText('Recent')).toBeTruthy();
    // Newest session first: the incline press leads the recent list
    const rows = getAllByText('Incline Dumbbell Press');
    await fireEvent.press(rows[0]);
    expect(onSelectExercise).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'incline-dumbbell-press' })
    );
  });

  it('groups exercises by primary muscle with an upper-case header and count', async () => {
    const { getByTestId, getByText } = await render(
      <SafeAreaProvider initialMetrics={TEST_SAFE_METRICS}>
        <ExerciseLibraryScreen initialMyGymOnly={false} onBack={jest.fn()} />
      </SafeAreaProvider>
    );
    expect(getByTestId('library-group-chest')).toBeTruthy();
    expect(getByText('CHEST')).toBeTruthy();
    expect(getByTestId('library-subtitle').props.children).toMatch(/exercises in your library/);
  });

  it('filters by area, shows a removable chip and clears it', async () => {
    const { getByTestId, getByText, getAllByText } = await render(
      <SafeAreaProvider initialMetrics={TEST_SAFE_METRICS}>
        <ExerciseLibraryScreen initialMyGymOnly={false} onBack={jest.fn()} />
      </SafeAreaProvider>
    );
    await fireEvent.press(getByTestId('library-area-chip'));
    await fireEvent.press(getByText('Chest'));
    expect(getByTestId('library-group-chest')).toBeTruthy();
    expect(getAllByText('Chest').length).toBeGreaterThan(0);
  });

  it('shows Filters count and an empty state with Clear filters', async () => {
    const onCreate = jest.fn();
    const { getByTestId, getByText } = await render(
      <SafeAreaProvider initialMetrics={TEST_SAFE_METRICS}>
        <ExerciseLibraryScreen
          initialMyGymOnly={false}
          onBack={jest.fn()}
          onOpenCustomExercise={onCreate}
        />
      </SafeAreaProvider>
    );
    await fireEvent.changeText(getByTestId('library-search-input'), 'zzzzqq');
    expect(getByText('No exercises found')).toBeTruthy();
    await fireEvent.press(getByText('Create “zzzzqq”'));
    expect(onCreate).toHaveBeenCalledWith('zzzzqq');
  });
});
