import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { ExerciseDetailScreen } from '../ExerciseDetailScreen';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 44, bottom: 34, left: 0, right: 0 }),
  SafeAreaProvider: ({ children }: any) => children,
  SafeAreaView: ({ children }: any) => children,
}));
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
jest.mock('../../components/ExerciseArt', () => ({ ExerciseArt: () => null }));
jest.mock('../../components/BodyMap', () => ({ BodyMap: () => null }));
jest.mock('@/navigation/OverlayContext', () => ({
  useBackHandler: jest.fn(),
}));
jest.mock('@/context', () => ({
  useGoals: () => ({ userGoals: { weightUnit: 'kg', currentWeightKg: 75 } }),
}));

const DEFAULT_SESSIONS: any[] = [
  {
    id: 's1',
    name: 'Monday',
    date: '2026-12-01',
    exercises: [
      {
        exerciseId: 'bench-press',
        sets: [
          { id: 'w', kind: 'W', weightKg: 100, reps: 10, done: true },
          { id: 'a', kind: 'N', weightKg: 60, reps: 10, done: true },
          { id: 'b', kind: 'N', weightKg: 80, reps: 5, done: true },
          { id: 'c', kind: 'N', weightKg: 90, reps: 10, done: false },
        ],
      },
    ],
  },
  {
    id: 's2',
    name: 'Friday',
    date: '2026-12-05',
    exercises: [
      {
        exerciseId: 'bench-press',
        sets: [
          { id: 'd', kind: 'N', weightKg: 60, reps: 15, done: true },
          { id: 'e', kind: 'N', weightKg: 80, reps: 3, done: true },
        ],
      },
    ],
  },
  {
    id: 'gone',
    name: 'Deleted',
    deleted: true,
    exercises: [
      {
        exerciseId: 'bench-press',
        sets: [{ id: 'x', kind: 'N', weightKg: 200, reps: 10, done: true }],
      },
    ],
  },
];

let mockSessions: any[] = DEFAULT_SESSIONS;
let mockRoutines: any[] = [
  {
    id: 'r1',
    name: 'Push A',
    archived: false,
    exercises: [{ exerciseId: 'bench-press', sets: 3, repMin: 8, repMax: 12 }],
    updatedAt: '',
  },
];

jest.mock('../../hooks/useTraining', () => ({
  useTraining: () => ({
    customExercises: [],
    routines: mockRoutines,
    settings: { defaultRestCompoundSec: 120, defaultRestIsolationSec: 90, bodyMapSex: 'male' },
    exerciseOverrides: {},
    setExerciseOverride: jest.fn(),
    saveCustomExercise: jest.fn(),
    sessions: mockSessions,
  }),
}));

describe('ExerciseDetailScreen history and records', () => {
  beforeEach(() => {
    mockSessions = DEFAULT_SESSIONS;
    mockRoutines = [
      {
        id: 'r1',
        name: 'Push A',
        archived: false,
        exercises: [{ exerciseId: 'bench-press', sets: 3, repMin: 8, repMax: 12 }],
        updatedAt: '',
      },
    ];
  });

  it('shows the best completed working set in each session and excludes deleted sessions', async () => {
    const { getByText, queryByText } = await render(
      <ExerciseDetailScreen exerciseId="bench-press" onBack={jest.fn()} />
    );
    expect(getByText('Best set: 60.0 kg × 10')).toBeTruthy();
    expect(getByText('Best set: 60.0 kg × 15')).toBeTruthy();
    expect(queryByText('Deleted')).toBeNull();
    expect(queryByText(/90.0 kg/)).toBeNull();
  });

  it('shows best working-set volume and maximum reps for each logged weight', async () => {
    const { getByText, getAllByText, queryByText, getByLabelText } = await render(
      <ExerciseDetailScreen exerciseId="bench-press" onBack={jest.fn()} />
    );
    await fireEvent.press(getByLabelText('See all history'));
    expect(getByText('Best set volume')).toBeTruthy();
    expect(getByText('900.0 kg')).toBeTruthy();
    expect(getAllByText('80.0 kg').length).toBeGreaterThan(0);
    expect(getByText('5 reps')).toBeTruthy();
    expect(getByText('60.0 kg')).toBeTruthy();
    expect(getByText('15 reps')).toBeTruthy();
    expect(queryByText('100.0 kg')).toBeNull();
  });

  it('shows honest bodyweight-only and assisted stats for legacy sessions without fabricating bodyWeightKg', async () => {
    const legacyBwSession = {
      id: 'leg_bw',
      name: 'Pull Day',
      date: '2026-11-15',
      exercises: [
        {
          exerciseId: 'pull-up',
          sets: [
            { id: 'bw1', kind: 'N', weightKg: 0, reps: 12, done: true },
            { id: 'bw2', kind: 'N', weightKg: 10, reps: 8, done: true },
          ],
        },
        {
          exerciseId: 'assisted-dip',
          sets: [{ id: 'as1', kind: 'N', weightKg: 20, reps: 8, done: true }],
        },
      ],
    };
    mockSessions = [legacyBwSession];

    const pullScreen = await render(
      <ExerciseDetailScreen exerciseId="pull-up" onBack={jest.fn()} />
    );
    expect(pullScreen.getAllByText(/BW × 12/).length).toBeGreaterThan(0);
    await fireEvent.press(pullScreen.getByLabelText('See all history'));
    expect(pullScreen.getByText(/\+10 kg × 8/)).toBeTruthy();
    expect(pullScreen.getAllByText(/est\. @ current BW/).length).toBeGreaterThan(0);
    expect(pullScreen.getAllByText('Best pure BW reps').length).toBeGreaterThan(0);
    expect(pullScreen.getAllByText('12 reps').length).toBeGreaterThan(0);
    expect(pullScreen.getByText('Best set volume (est. @ current BW)')).toBeTruthy();
    expect(legacyBwSession).not.toHaveProperty('bodyWeightKg');

    const assistScreen = await render(
      <ExerciseDetailScreen exerciseId="assisted-dip" onBack={jest.fn()} />
    );
    await fireEvent.press(assistScreen.getByLabelText('See all history'));
    expect(assistScreen.getAllByText(/−20 kg assisted × 8/).length).toBeGreaterThan(0);
  });

  it('offers Add to workout as the one primary action and Add to routine in the overflow menu', async () => {
    const onAddToWorkout = jest.fn();
    const onAddToRoutine = jest.fn();
    const onCreateRoutineWithExercise = jest.fn();

    const { getByText, getByTestId, getByLabelText } = await render(
      <ExerciseDetailScreen
        exerciseId="bench-press"
        hasLiveWorkout
        onBack={jest.fn()}
        onAddToWorkout={onAddToWorkout}
        onAddToRoutine={onAddToRoutine}
        onCreateRoutineWithExercise={onCreateRoutineWithExercise}
      />
    );

    expect(getByText('Add to workout')).toBeTruthy();
    await fireEvent.press(getByLabelText('Exercise options'));
    await fireEvent.press(getByText('Add to routine'));
    expect(getByTestId('add-to-routine-sheet')).toBeTruthy();
    expect(getByText('Add to Push A')).toBeTruthy();

    await fireEvent.press(getByTestId('add-to-routine-r1'));
    expect(onAddToRoutine).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'bench-press' }),
      'r1'
    );

    await fireEvent.press(getByLabelText('Exercise options'));
    await fireEvent.press(getByTestId('detail-menu-add-to-routine'));
    await fireEvent.press(getByTestId('create-routine-with-exercise-btn'));
    expect(onCreateRoutineWithExercise).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'bench-press' })
    );
  });

  it('shows the record card, the NEXT target and the empty history state', async () => {
    const full = await render(<ExerciseDetailScreen exerciseId="bench-press" onBack={jest.fn()} />);
    expect(full.getByText('PERSONAL RECORD')).toBeTruthy();
    expect(full.getByText('BEST SET')).toBeTruthy();
    expect(full.getByText('BEST WORKOUT')).toBeTruthy();
    expect(full.getByTestId('detail-next-card')).toBeTruthy();
    expect(full.getByText('PRIMARY')).toBeTruthy();

    mockSessions = [];
    const empty = await render(
      <ExerciseDetailScreen exerciseId="bench-press" onBack={jest.fn()} />
    );
    expect(empty.queryByTestId('detail-pr-card')).toBeNull();
    expect(empty.queryByTestId('detail-next-card')).toBeNull();
    expect(empty.getByText(/No sessions logged yet/)).toBeTruthy();
  });

  it('opens the full trend from the history sheet', async () => {
    const onOpen = jest.fn();
    const screen = await render(
      <ExerciseDetailScreen
        exerciseId="bench-press"
        onBack={jest.fn()}
        onOpenProgressChart={onOpen}
      />
    );
    await fireEvent.press(screen.getByLabelText('See all history'));
    await fireEvent.press(screen.getByTestId('detail-history-full-view'));
    expect(onOpen).toHaveBeenCalledWith('bench-press');
  });

  it('swaps to a similar exercise in place', async () => {
    const screen = await render(
      <ExerciseDetailScreen exerciseId="bench-press" onBack={jest.fn()} />
    );
    expect(screen.getByTestId('detail-pr-card')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Similar'));
    const rows = screen.getAllByTestId(/^detail-similar-/);
    expect(rows.length).toBeGreaterThan(0);
    await fireEvent.press(rows[0]);
    expect(screen.queryByTestId('detail-pr-card')).toBeNull();
  });
});
