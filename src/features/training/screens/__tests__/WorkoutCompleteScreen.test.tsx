import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StyleSheet } from 'react-native';
import { Colors } from '@/theme/colors';
import { WorkoutCompleteScreen } from '../WorkoutCompleteScreen';

const mockClearSummary = jest.fn();
const mockSetSelectedDate = jest.fn();
const mockSaveSession = jest.fn(async () => undefined);
const mockSaveRoutine = jest.fn();
const mockUpdateSettings = jest.fn();
const mockOpenModal = jest.fn();
let mockProtein = 60;
let mockHydrated = true;
let mockExercises: any[] = [];
let mockPrs: any[] = [
  {
    kind: 'e1rm',
    exerciseId: 'barbell-bench-press',
    exerciseName: 'Barbell Bench Press',
    setId: 's1',
    weightKg: 80,
    reps: 8,
    value: 101.3,
  },
];

jest.mock('@/navigation/OverlayContext', () => ({
  useOverlayActions: () => ({ openModal: mockOpenModal }),
  useBackHandler: jest.fn(),
}));

jest.mock('@expo/vector-icons', () => ({
  Ionicons: () => null,
}));

// CountUp shows its final value immediately under reduced motion
jest.mock('@/components/motion/useReducedMotionPref', () => ({
  useReducedMotionPref: () => true,
}));
// Record the confetti trigger instead of animating particles
const mockConfettiTriggers: number[] = [];
jest.mock('@/components/motion/Confetti', () => ({
  Confetti: ({ trigger }: { trigger: number }) => {
    mockConfettiTriggers.push(trigger);
    return null;
  },
}));
const mockHaptic = jest.fn();
jest.mock('@/components/motion/haptic', () => ({
  fireHaptic: (k: string) => mockHaptic(k),
}));
let mockSessions: any[] = [];
let mockStreakWeeks = 0;
jest.mock('../../services/trainingAnalytics', () => ({
  ...jest.requireActual('../../services/trainingAnalytics'),
  computeWeeklyTrainingStreak: () => mockStreakWeeks,
}));
let mockWeeklyGoal: number | undefined;

jest.mock('react-native-svg', () => ({
  __esModule: true,
  default: ({ children }: any) => children,
  Path: () => null,
}));

jest.mock('@/context', () => ({
  useGoals: () => ({ userGoals: { weightUnit: 'kg', targetProtein: 120 } }),
  useDailyLog: () => ({
    upsertTrainingActivity: jest.fn(),
    dailyLogs: {
      '2026-12-06': { meals: [{ protein: mockProtein }] },
      '2026-12-05': { meals: [{ protein: 100 }] },
    },
    todayStr: '2026-12-06',
    isDailyLogHydrated: mockHydrated,
    setSelectedDate: mockSetSelectedDate,
  }),
}));

jest.mock('../../hooks/useTraining', () => ({
  useTraining: () => ({
    settings: {
      addWorkoutKcalToBudget: false,
      muscleSetTarget: 10,
      weeklyWorkoutGoal: mockWeeklyGoal,
    },
    sessions: mockSessions,
    customExercises: [],
    saveSession: mockSaveSession,
    saveRoutine: mockSaveRoutine,
    updateSettings: mockUpdateSettings,
  }),
}));

jest.mock('../../hooks/useTrainingSession', () => ({
  useTrainingSession: () => ({
    completedSummary: {
      countedKcalAddedToBudget: false,
      prs: mockPrs,
      session: {
        id: 'ses_1',
        date: '2026-12-06',
        name: 'Upper Push',
        startedAt: new Date(Date.now() - 2700_000).toISOString(),
        endedAt: new Date().toISOString(),
        durationSec: 2700,
        exercises: mockExercises,
        totalVolumeKg: 3200,
        completedSets: 12,
        estimatedGrossKcal: 260,
        estimatedNetKcal: 205,
        overlapStepsKcal: 25,
        countedKcal: 180,
        prCount: mockPrs.length,
        updatedAt: '2026-12-06T10:45:00.000Z',
      },
    },
    clearCompletedSummary: mockClearSummary,
  }),
}));

const TEST_SAFE_METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

const flat = (style: any) => StyleSheet.flatten(style);

describe('WorkoutCompleteScreen', () => {
  beforeEach(() => {
    mockProtein = 60;
    mockHydrated = true;
    mockExercises = [];
    mockPrs = [
      {
        kind: 'e1rm',
        exerciseId: 'barbell-bench-press',
        exerciseName: 'Barbell Bench Press',
        setId: 's1',
        weightKg: 80,
        reps: 8,
        value: 101.3,
      },
    ];
    mockSessions = [{ id: 'prev', startedAt: '2020-01-01T00:00:00.000Z' }];
    mockWeeklyGoal = undefined;
    mockConfettiTriggers.length = 0;
    jest.clearAllMocks();
  });
  it('renders honest net calorie breakdown, PR banner, and clears on Done', async () => {
    const { getByText, getByTestId } = await render(
      <SafeAreaProvider initialMetrics={TEST_SAFE_METRICS}>
        <WorkoutCompleteScreen />
      </SafeAreaProvider>
    );

    expect(getByText('WORKOUT LOGGED')).toBeTruthy();
    expect(getByText('1 new record')).toBeTruthy();
    expect(getByText('New personal record')).toBeTruthy();
    expect(getByText(/25 kcal removed because your step count already covers it/)).toBeTruthy();
    expect(getByText(/Barbell Bench Press/)).toBeTruthy();
    // Tiles use formatters, not raw seconds or clocks
    expect(getByText('45:00')).toBeTruthy();
    expect(getByText('3,200 kg')).toBeTruthy();

    await fireEvent.press(getByTestId('workout-complete-done-btn'));
    expect(mockClearSummary).toHaveBeenCalled();
  });

  it('picks the headline by priority: weekly goal, streak, then the default', async () => {
    mockPrs = [];
    const wrap = () =>
      render(
        <SafeAreaProvider initialMetrics={TEST_SAFE_METRICS}>
          <WorkoutCompleteScreen />
        </SafeAreaProvider>
      );

    mockSessions = [{ id: 'prev', startedAt: '2020-01-01T00:00:00.000Z' }];
    mockStreakWeeks = 0;
    const plain = await wrap();
    expect(plain.getByText('Another one in the bank')).toBeTruthy();
    await plain.unmount();

    mockStreakWeeks = 2;
    const streak = await wrap();
    expect(streak.getByText('Streak alive')).toBeTruthy();
    expect(
      streak.getByText('2 weeks in a row hitting your weekly goal. The hard part is not stopping.')
    ).toBeTruthy();
    await streak.unmount();
  });

  it('celebrates the first-ever workout with its own headline', async () => {
    mockPrs = [];
    mockSessions = [];
    const first = await render(
      <SafeAreaProvider initialMetrics={TEST_SAFE_METRICS}>
        <WorkoutCompleteScreen />
      </SafeAreaProvider>
    );
    expect(first.getByText('First workout done')).toBeTruthy();
  });

  it('shows today’s protein remaining and opens food logging for today', async () => {
    const { getByText, getByTestId } = await render(
      <SafeAreaProvider initialMetrics={TEST_SAFE_METRICS}>
        <WorkoutCompleteScreen />
      </SafeAreaProvider>
    );
    expect(getByText('You have 60 g protein left today · Tap to log')).toBeTruthy();
    await fireEvent.press(getByTestId('workout-protein-hint'));
    expect(mockClearSummary).toHaveBeenCalled();
    expect(mockSetSelectedDate).toHaveBeenCalledWith('2026-12-06');
    expect(mockOpenModal).toHaveBeenCalledWith({ type: 'foodLog' });
  });

  it('reports a met goal without negative remaining protein', async () => {
    mockProtein = 150;
    const { getByText } = await render(
      <SafeAreaProvider initialMetrics={TEST_SAFE_METRICS}>
        <WorkoutCompleteScreen />
      </SafeAreaProvider>
    );
    expect(getByText('Your protein goal is met today · Tap to log food')).toBeTruthy();
  });

  it('does not display an unreliable hint while daily logs are hydrating', async () => {
    mockHydrated = false;
    const { queryByTestId } = await render(
      <SafeAreaProvider initialMetrics={TEST_SAFE_METRICS}>
        <WorkoutCompleteScreen />
      </SafeAreaProvider>
    );
    expect(queryByTestId('workout-protein-hint')).toBeNull();
  });

  it('displays Muscles Worked summary and BW Reps PR labels cleanly', async () => {
    mockExercises = [
      {
        uid: 'ex1',
        exerciseId: 'bench-press',
        name: 'Barbell Bench Press',
        primaryMuscle: 'chest',
        exerciseType: 'weight_reps',
        restSec: 120,
        sets: [
          { id: 'w1', kind: 'W', weightKg: 40, reps: 10, done: true },
          { id: 'n1', kind: 'N', weightKg: 80, reps: 8, done: true },
          { id: 'n2', kind: 'N', weightKg: 80, reps: 8, done: true },
        ],
      },
    ];
    mockPrs = [
      {
        kind: 'bw_reps',
        exerciseId: 'pull-up',
        exerciseName: 'Pull-up',
        setId: 'p1',
        weightKg: 0,
        reps: 14,
        value: 14,
      },
    ];

    const { getByTestId, getByText } = await render(
      <SafeAreaProvider initialMetrics={TEST_SAFE_METRICS}>
        <WorkoutCompleteScreen />
      </SafeAreaProvider>
    );

    expect(getByTestId('workout-complete-muscles-card')).toBeTruthy();
    expect(getByText('Chest · 2 sets')).toBeTruthy();
    expect(getByText(/Pull-up · BW REPS \(BW × 14\)/)).toBeTruthy();
  });

  it('shows the calorie tile in terracotta (Colors.primary) tagged Estimated', async () => {
    const { getByTestId, getByText } = await render(
      <SafeAreaProvider initialMetrics={TEST_SAFE_METRICS}>
        <WorkoutCompleteScreen />
      </SafeAreaProvider>
    );
    const value = getByTestId('workout-complete-kcal-tile-value');
    expect(flat(value.props.style).color).toBe(Colors.primary);
    expect(flat(value.props.style).fontSize).toBe(32);
    expect(getByText('Estimated')).toBeTruthy();
  });

  it('saves the session as a routine from working sets only', async () => {
    mockExercises = [
      {
        uid: 'ex1',
        exerciseId: 'bench-press',
        name: 'Barbell Bench Press',
        primaryMuscle: 'chest',
        exerciseType: 'weight_reps',
        restSec: 120,
        sets: [
          { id: 'w1', kind: 'W', weightKg: 40, reps: 10, done: true },
          { id: 'n1', kind: 'N', weightKg: 80, reps: 8, done: true },
          { id: 'n2', kind: 'N', weightKg: 82.5, reps: 6, done: true },
        ],
      },
    ];
    const { getByTestId } = await render(
      <SafeAreaProvider initialMetrics={TEST_SAFE_METRICS}>
        <WorkoutCompleteScreen />
      </SafeAreaProvider>
    );
    await fireEvent.press(getByTestId('workout-complete-save-routine'));
    expect(mockSaveRoutine).toHaveBeenCalledTimes(1);
    const routine = mockSaveRoutine.mock.calls[0][0];
    expect(routine.name).toBe('Upper Push');
    expect(routine.exercises[0]).toMatchObject({
      exerciseId: 'bench-press',
      sets: 2,
      repMin: 6,
      repMax: 8,
      targetWeightKg: 82.5,
    });
  });

  it('saves the note on blur and does not save again when nothing changed', async () => {
    const { getByTestId } = await render(
      <SafeAreaProvider initialMetrics={TEST_SAFE_METRICS}>
        <WorkoutCompleteScreen />
      </SafeAreaProvider>
    );
    const input = getByTestId('workout-complete-note');
    await fireEvent.changeText(input, 'Felt strong');
    await fireEvent(input, 'blur');
    expect(mockSaveSession).toHaveBeenCalledWith(expect.objectContaining({ note: 'Felt strong' }));
    mockSaveSession.mockClear();
    await fireEvent(input, 'blur');
    await fireEvent.press(getByTestId('workout-complete-done-btn'));
    expect(mockSaveSession).not.toHaveBeenCalled();
  });

  it('flushes a pending note when the screen unmounts before the debounce fires', async () => {
    const { getByTestId, unmount } = await render(
      <SafeAreaProvider initialMetrics={TEST_SAFE_METRICS}>
        <WorkoutCompleteScreen />
      </SafeAreaProvider>
    );
    await fireEvent.changeText(getByTestId('workout-complete-note'), 'Left shoulder tight');
    expect(mockSaveSession).not.toHaveBeenCalled();
    await unmount();
    expect(mockSaveSession).toHaveBeenCalledWith(
      expect.objectContaining({ note: 'Left shoulder tight' })
    );
  });

  describe('celebration (M17 large)', () => {
    const render1 = () =>
      render(
        <SafeAreaProvider initialMetrics={TEST_SAFE_METRICS}>
          <WorkoutCompleteScreen />
        </SafeAreaProvider>
      );

    it('fires one confetti burst, with haptics, when the session has a PR, and not again on re-render', async () => {
      const view = await render1();
      expect(mockConfettiTriggers).toContain(1);
      expect(mockHaptic).toHaveBeenCalledWith('success');
      expect(mockHaptic).toHaveBeenCalledWith('heavy');
      const successCalls = mockHaptic.mock.calls.filter(c => c[0] === 'success').length;
      await view.rerender(
        <SafeAreaProvider initialMetrics={TEST_SAFE_METRICS}>
          <WorkoutCompleteScreen />
        </SafeAreaProvider>
      );
      expect(mockHaptic.mock.calls.filter(c => c[0] === 'success').length).toBe(successCalls);
      expect(new Set(mockConfettiTriggers.filter(t => t > 0))).toEqual(new Set([1]));
    });

    it('stays idle with no PR and no weekly goal reached', async () => {
      mockPrs = [];
      mockWeeklyGoal = 3;
      await render1();
      expect(mockConfettiTriggers.every(t => t === 0)).toBe(true);
      expect(mockHaptic).not.toHaveBeenCalledWith('heavy');
    });

    it('fires when this session completes the weekly goal', async () => {
      mockPrs = [];
      mockWeeklyGoal = 1;
      await render1();
      expect(mockConfettiTriggers).toContain(1);
    });
  });
});
