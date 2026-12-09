import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { toDateString } from '@/utils/dateUtils';
import { TrainingDashboardScreen } from '../TrainingDashboardScreen';

jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('react-native-svg', () => ({
  __esModule: true,
  default: ({ children }: any) => children,
  Path: () => null,
  Circle: () => null,
}));
jest.mock('@/navigation/OverlayContext', () => ({ useBackHandler: jest.fn() }));
jest.mock('@/context', () => ({
  useGoals: () => ({ userGoals: { weightUnit: 'kg', currentWeightKg: 74 } }),
}));

const mockStart = jest.fn();
jest.mock('../../hooks/useStartWorkout', () => ({
  useStartWorkout: () => ({ start: mockStart }),
}));
jest.mock('../../hooks/useTrainingSession', () => ({
  useTrainingSession: () => ({ draft: null, expand: jest.fn() }),
}));

let mockExperience: string | null = 'new';
jest.mock('../../hooks/useLocalStore', () => ({
  useLocalStore: () => ({ data: { experience: mockExperience } }),
}));

const mockSkip = jest.fn();
const mockActivate = jest.fn();
let mockTraining: any;

jest.mock('../../hooks/useTraining', () => ({
  useTraining: () => mockTraining,
}));

const baseTraining = () => ({
  sessions: [],
  routines: [],
  programs: [
    {
      id: 'p1',
      name: 'Push pull',
      daysPerWeek: 3,
      level: 'Beginner',
      days: [
        { label: 'Push', exercises: ['bench-press'] },
        { label: 'Pull', exercises: ['barbell-row'] },
      ],
    },
    {
      id: 'prog_fb_beg',
      name: 'Full Body Beginner',
      daysPerWeek: 3,
      level: 'Beginner',
      days: [
        { label: 'Day A', exercises: ['goblet-squat', 'dumbbell-bench-press', 'lat-pulldown'] },
        { label: 'Day B', exercises: ['romanian-deadlift'] },
      ],
    },
    {
      id: 'prog_ul',
      name: 'Upper / Lower',
      daysPerWeek: 4,
      level: 'Intermediate',
      days: [{ label: 'Upper A', exercises: ['bench-press', 'barbell-row'] }],
    },
  ],
  customExercises: [],
  activeProgram: null,
  activeGym: { id: 'g', name: 'Home gym' },
  settings: { weeklyWorkoutGoal: 3, bodyMapSex: 'male', muscleSetTarget: 10 },
  skipTodayProgramDay: mockSkip,
  activateProgram: mockActivate,
});

const METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

const renderScreen = (onNavigate = jest.fn()) =>
  render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <TrainingDashboardScreen hideHeader onBack={jest.fn()} onNavigate={onNavigate} />
    </SafeAreaProvider>
  );

const todaySession = (extra: Record<string, unknown> = {}) => ({
  id: 'today',
  name: 'Push day',
  date: toDateString(),
  startedAt: new Date().toISOString(),
  endedAt: new Date().toISOString(),
  durationSec: 1800,
  totalVolumeKg: 1000,
  completedSets: 8,
  prCount: 1,
  exercises: [],
  ...extra,
});

const rotation = {
  programId: 'p1',
  scheduleKind: 'rotation',
  weekdays: [],
  rotationIndex: 0,
  weekNumber: 1,
  startedAt: '2026-12-01T00:00:00.000Z',
};

describe('TrainingDashboardScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockTraining = baseTraining();
    mockExperience = 'new';
  });

  it('shows the week strip above the hero, with no date heading', async () => {
    mockTraining.sessions = [todaySession()];
    const screen = await renderScreen();
    expect(screen.queryByText('TODAY')).toBeNull();
    expect(screen.queryByText('This week', { exact: true })).toBeTruthy();
    const json = JSON.stringify(screen.toJSON());
    expect(json.indexOf('dashboard-week"')).toBeGreaterThan(-1);
    expect(json.indexOf('dashboard-week"')).toBeLessThan(json.indexOf('dashboard-hero'));
    expect(screen.getByTestId('dashboard-streak')).toBeTruthy();
  });

  it('the Progress tile navigates to progress', async () => {
    const onNavigate = jest.fn();
    const screen = await renderScreen(onNavigate);
    await fireEvent.press(screen.getByTestId('dashboard-tile-progress'));
    expect(onNavigate).toHaveBeenCalledWith('progress');
  });

  it('new user: first-workout hero, how it works and tiles; no stats, activity or snapshot', async () => {
    const onNavigate = jest.fn();
    const screen = await renderScreen(onNavigate);

    expect(screen.getByTestId('dashboard-week')).toBeTruthy();
    expect(screen.queryByText('No workout logged')).toBeNull();
    expect(screen.getByText('YOUR FIRST WORKOUT')).toBeTruthy();
    expect(screen.getByText('Full Body Beginner')).toBeTruthy();
    expect(screen.getByText('3 exercises · ~30 min · made for beginners')).toBeTruthy();
    expect(screen.getByLabelText('Start first workout')).toBeTruthy();
    expect(screen.queryByTestId('dashboard-follow-program')).toBeNull();
    expect(screen.getByText('How it works')).toBeTruthy();
    expect(screen.getByText('Log every set')).toBeTruthy();
    expect(screen.getByTestId('dashboard-tile-library')).toBeTruthy();
    expect(screen.queryByTestId('dashboard-week-stats')).toBeNull();
    expect(screen.queryByTestId('dashboard-streak')).toBeNull();
    expect(screen.queryByTestId('dashboard-programs')).toBeNull();
    expect(screen.queryByTestId('dashboard-activity')).toBeNull();
    expect(screen.queryByTestId('dashboard-muscle-snapshot')).toBeNull();

    await fireEvent.press(screen.getByTestId('dashboard-start-btn'));
    expect(mockStart).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: 'todayPlan',
        day: expect.objectContaining({ label: 'Day A' }),
      })
    );
    await fireEvent.press(screen.getByTestId('dashboard-choose-own'));
    expect(onNavigate).toHaveBeenCalledWith('trainFocus');
  });

  it('some experience: recommends Upper / Lower without beginner wording', async () => {
    mockExperience = 'some';
    const screen = await renderScreen();
    expect(screen.getByText('YOUR FIRST WORKOUT')).toBeTruthy();
    expect(screen.getByText('Upper / Lower')).toBeTruthy();
    expect(screen.getByText('2 exercises · ~25 min')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('dashboard-start-btn'));
    expect(mockStart).toHaveBeenCalledWith(
      expect.objectContaining({ day: expect.objectContaining({ label: 'Upper A' }) })
    );
    expect(screen.getByText('How it works')).toBeTruthy();
  });

  it.each(['experienced', null])('experience %s: no program push', async exp => {
    mockExperience = exp;
    const onNavigate = jest.fn();
    const screen = await renderScreen(onNavigate);
    expect(screen.getByText('YOUR FIRST WORKOUT')).toBeTruthy();
    expect(screen.getByText('Start training')).toBeTruthy();
    expect(screen.getByText('Choose exercises or start an empty workout')).toBeTruthy();
    expect(screen.getByText('How it works')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('dashboard-start-btn'));
    expect(onNavigate).toHaveBeenCalledWith('trainFocus');
    expect(mockStart).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('dashboard-follow-program'));
    expect(onNavigate).toHaveBeenCalledWith('routines', { segment: 'programs' });
  });

  it('tiles use plain names', async () => {
    const screen = await renderScreen();
    for (const label of ['Progress', 'Exercises', 'Plans', 'History', 'Tools']) {
      expect(screen.getByText(label, { exact: true })).toBeTruthy();
    }
    expect(screen.getByText('Calculators and timers')).toBeTruthy();
  });

  it("no plan with history: the hero shows today's focus and opens the body map pre-selected", async () => {
    mockTraining.sessions = [
      todaySession({
        id: 'old',
        date: '2026-12-01',
        startedAt: '2026-12-01T10:00:00.000Z',
        exercises: [
          {
            uid: 'u1',
            exerciseId: 'bench-press',
            name: 'Bench press',
            primaryMuscle: 'chest',
            sets: [{ id: 's', kind: 'N', done: true, reps: 8 }],
          },
        ],
      }),
    ];
    const onNavigate = jest.fn();
    const screen = await renderScreen(onNavigate);

    expect(screen.getByTestId('dashboard-hero').props.accessibilityLabel).toBe('focus');
    expect(screen.getByText('SUGGESTED FOR TODAY')).toBeTruthy();
    expect(screen.getByText('Upper back, biceps & traps')).toBeTruthy();
    expect(screen.queryByText('PULL DAY')).toBeNull();
    expect(screen.getByText(/\d exercises · ~\d+ min/)).toBeTruthy();

    await fireEvent.press(screen.getByTestId('dashboard-start-btn'));
    expect(onNavigate).toHaveBeenCalledWith('trainFocus', {
      muscles: ['upper-back', 'biceps', 'trapezius'],
    });
  });

  it('planned routine: starts the plan from the hero and offers the plan menu', async () => {
    mockTraining.activeProgram = rotation;
    const screen = await renderScreen();

    expect(screen.getByTestId('dashboard-hero').props.accessibilityLabel).toBe('planned');
    expect(screen.getByText("TODAY'S ROUTINE")).toBeTruthy();
    expect(screen.getByTestId('dashboard-start-btn').props.accessibilityLabel).toBe('Start Push');
    await fireEvent.press(screen.getByTestId('dashboard-start-btn'));
    expect(mockStart).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: 'todayPlan',
        day: expect.objectContaining({ label: 'Push' }),
      })
    );
    expect(screen.getByTestId('dashboard-plan-menu')).toBeTruthy();
  });

  it('offers Undo after skipping today from the plan menu and restores the programme state', async () => {
    mockTraining.activeProgram = rotation;
    const screen = await renderScreen();

    await fireEvent.press(screen.getByTestId('dashboard-plan-menu'));
    await fireEvent.press(screen.getByTestId('skip-today-btn'));
    expect(mockSkip).toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('undo-toast-undo'));
    expect(mockActivate).toHaveBeenCalledWith(rotation);
  });

  it('plan menu can start tomorrow’s workout today', async () => {
    mockTraining.activeProgram = rotation;
    const screen = await renderScreen();
    await fireEvent.press(screen.getByTestId('dashboard-plan-menu'));
    await fireEvent.press(screen.getByTestId('do-tomorrow-btn'));
    expect(mockStart).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: 'todayPlan',
        day: expect.objectContaining({ label: 'Pull' }),
      })
    );
  });

  it('rest day: shows the next workout and Train anyway, without a plan menu', async () => {
    const tomorrow = (new Date().getDay() + 1) % 7;
    mockTraining.activeProgram = {
      ...rotation,
      scheduleKind: 'weekdays',
      weekdays: [tomorrow],
    };
    const screen = await renderScreen();

    expect(screen.getByTestId('dashboard-hero').props.accessibilityLabel).toBe('rest');
    expect(screen.getByText('Rest day')).toBeTruthy();
    expect(screen.getByText('WEEKLY PLAN')).toBeTruthy();
    expect(screen.getByText(/Next: Push/)).toBeTruthy();
    expect(screen.getByTestId('dashboard-start-btn').props.accessibilityLabel).toBe('Train anyway');
    expect(screen.queryByTestId('dashboard-plan-menu')).toBeNull();
  });

  it('done today: shows Train again and nice-work copy', async () => {
    mockTraining.sessions = [todaySession()];
    const screen = await renderScreen();

    expect(screen.getByTestId('dashboard-hero').props.accessibilityLabel).toBe('done');
    expect(screen.getByText('Done for today · nice work')).toBeTruthy();
    expect(screen.getAllByText('Train again').length).toBeGreaterThan(0);
    expect(screen.queryByTestId('dashboard-plan-menu')).toBeNull();
  });

  it('this-week tiles sum sets and PRs, and the goal ring reads workouts over goal', async () => {
    mockTraining.sessions = [todaySession({ completedSets: 12, prCount: 2 })];
    const screen = await renderScreen();

    expect(screen.getByTestId('dashboard-week-stats')).toBeTruthy();
    expect(screen.getByText('LIFTED')).toBeTruthy();
    expect(screen.getByText('RECORDS')).toBeTruthy();
    expect(screen.getByTestId('week-goal-ring')).toBeTruthy();
    expect(screen.getByText('1/3 workouts')).toBeTruthy();
    expect(screen.getByTestId('dashboard-stat-volume').props.children).toMatch(/1[, ]?000 kg/);
  });

  it('lists routines most recently done first and opens one in the editor', async () => {
    mockTraining.routines = [
      {
        id: 'r1',
        name: 'Legs',
        archived: false,
        exercises: [{ exerciseId: 'squat' }],
        lastDoneAt: '2026-11-01T10:00:00.000Z',
      },
      {
        id: 'r2',
        name: 'Upper',
        archived: false,
        exercises: [],
        lastDoneAt: '2026-12-01T10:00:00.000Z',
      },
    ];
    const onNavigate = jest.fn();
    const screen = await renderScreen(onNavigate);

    const ids = screen.getAllByTestId(/^dashboard-routine-/).map(n => n.props.testID as string);
    expect(ids).toEqual(['dashboard-routine-r2', 'dashboard-routine-r1']);
    await fireEvent.press(screen.getByTestId('dashboard-routine-r1'));
    expect(onNavigate).toHaveBeenCalledWith('routineEditor', { routineId: 'r1' });
  });

  it('hides the routines strip when there are no routines', async () => {
    const screen = await renderScreen();
    expect(screen.queryByTestId('dashboard-routines')).toBeNull();
  });
});
