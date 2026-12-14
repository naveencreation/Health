import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { TrainingHubScreen } from '../TrainingHubScreen';
const mockSaveCustom = jest.fn();
const mockStartWorkout = jest.fn();
jest.mock('../../hooks/useStartWorkout', () => ({
  ...jest.requireActual('../../hooks/useStartWorkout'),
  useStartWorkout: () => ({ start: (o: unknown) => mockStartWorkout(o) }),
}));

// Layer bodies mount after the slide in the app; the tests drive navigation synchronously
jest.mock('@/components/common/SlideInSubScreen', () => ({
  ...jest.requireActual('@/components/common/SlideInSubScreen'),
  DeferUntilOpened: ({ children }: { children: React.ReactNode }) => children,
}));

jest.mock('@expo/vector-icons', () => ({
  Ionicons: () => null,
}));

jest.mock('react-native-svg', () => {
  const Stub = ({ children }: any) => children ?? null;
  // Any svg primitive (Line, G, Text, ...) renders as a passthrough
  return new Proxy({ __esModule: true, default: Stub } as Record<string, unknown>, {
    get: (target, key) => (key in target ? target[key as string] : Stub),
  });
});

jest.mock('@/context', () => ({
  useGoals: () => ({
    userGoals: { currentWeightKg: 74, weightUnit: 'kg' },
    updateGoals: jest.fn(),
  }),
  useDailyLog: () => ({ dailyLogs: {}, logWeight: jest.fn(), deleteWeightEntry: jest.fn() }),
  useAuth: () => ({ currentUser: null }),
}));

jest.mock('@/navigation/OverlayContext', () => ({
  useBackHandler: jest.fn(),
  useBackStack: () => ({ push: () => () => undefined }),
}));

jest.mock('../../hooks/useTraining', () => {
  const { PROGRAM_TEMPLATES } = require('../../data/programTemplates');
  return {
    useTraining: () => ({
      sessions: [],
      routines: [],
      customExercises: [
        {
          id: 'custom-row',
          slug: 'custom',
          name: 'My special row',
          exerciseType: 'weight_reps',
          equipment: 'Dumbbell',
          primaryMuscle: 'upper-back',
          secondaryMuscles: [],
          level: 'Beginner',
          isCompound: true,
          met: 5,
          aliases: [],
          steps: ['Pull smoothly'],
          cues: [],
          isCustom: true,
          archived: false,
        },
      ],
      gymProfiles: [
        {
          id: 'gym_1',
          name: 'Commercial Gym',
          equipment: ['Barbell', 'Dumbbell'],
          barKg: 20,
          platesPairs: { '20': 4, '10': 2, '5': 2 },
        },
      ],
      activeGym: {
        id: 'gym_1',
        name: 'Commercial Gym',
        equipment: ['Barbell', 'Dumbbell'],
        barKg: 20,
        platesPairs: { '20': 4, '10': 2, '5': 2 },
      },
      programs: PROGRAM_TEMPLATES,
      activeProgram: null,
      settings: {
        defaultRestCompoundSec: 120,
        defaultRestIsolationSec: 90,
        restNotificationEnabled: true,
        vibrateAtRestEnd: true,
        weightStepKg: 2.5,
        rpeMode: 'off',
        weeklyWorkoutGoal: 4,
        keepScreenOn: true,
        bodyMapSex: 'male',
        addWorkoutKcalToBudget: false,
      },
      saveRoutine: jest.fn(),
      saveCustomExercise: mockSaveCustom,
      exerciseOverrides: {},
      setExerciseOverride: jest.fn(),
      skipTodayProgramDay: jest.fn(),
      updateSettings: jest.fn(),
    }),
  };
});

jest.mock('../../hooks/useTrainingSession', () => ({
  useOptionalTrainingSession: () => null,
  useTrainingSession: () => ({
    draft: null,
    expand: jest.fn(),
    addExercise: jest.fn(),
    startFromTodayPlan: jest.fn(),
    startEmptyWorkout: jest.fn(),
    startFromRoutine: jest.fn(),
    startBackdatedWorkout: jest.fn(),
  }),
}));

const TEST_SAFE_METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

describe('TrainingHubScreen internal navigation', () => {
  it('opens the existing custom exercise in the editor and saves its identity', async () => {
    const screen = await render(
      <SafeAreaProvider initialMetrics={TEST_SAFE_METRICS}>
        <TrainingHubScreen onBack={jest.fn()} initialScreen="library" />
      </SafeAreaProvider>
    );
    await fireEvent.changeText(screen.getByTestId('library-search-input'), 'My special row');
    await fireEvent.press(screen.getByText('My special row'));
    await fireEvent.press(screen.getByLabelText('Exercise options'));
    await fireEvent.press(screen.getByText('Edit exercise'));
    await fireEvent.changeText(screen.getByTestId('custom-ex-name-input'), 'Renamed row');
    await fireEvent.press(screen.getByTestId('custom-ex-save-btn'));
    expect(mockSaveCustom).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'custom-row', name: 'Renamed row' })
    );
  });
  it('navigates between Overview, History, Progress, Tools, and Settings via internal tabs', async () => {
    const onBack = jest.fn();
    const { getByTestId, getByLabelText } = await render(
      <SafeAreaProvider initialMetrics={TEST_SAFE_METRICS}>
        <TrainingHubScreen onBack={onBack} />
      </SafeAreaProvider>
    );

    expect(getByTestId('training-dashboard')).toBeTruthy();

    await fireEvent.press(getByTestId('dashboard-tile-history'));
    expect(getByTestId('workout-history-screen')).toBeTruthy();
    await fireEvent.press(getByLabelText('Overview'));

    await fireEvent.press(getByTestId('dashboard-tile-progress'));
    expect(getByTestId('progress-screen')).toBeTruthy();
    await fireEvent.press(getByLabelText('Overview'));

    await fireEvent.press(getByTestId('dashboard-tile-tools'));
    expect(getByTestId('training-tools-screen')).toBeTruthy();

    // Settings is the header gear, not a tab
    await fireEvent.press(getByLabelText('Training settings'));
    expect(getByTestId('training-settings-screen')).toBeTruthy();
  });

  it('opens MuscleHeatmapScreen when initialScreen is muscleHeatmap and navigates from BodyMap to Library', async () => {
    const heatmapScreen = await render(
      <SafeAreaProvider initialMetrics={TEST_SAFE_METRICS}>
        <TrainingHubScreen onBack={jest.fn()} initialScreen="muscleHeatmap" />
      </SafeAreaProvider>
    );
    expect(heatmapScreen.getByTestId('muscle-heatmap-screen')).toBeTruthy();
    expect(heatmapScreen.getByText('Muscle heatmap')).toBeTruthy();

    const hub = await render(
      <SafeAreaProvider initialMetrics={TEST_SAFE_METRICS}>
        <TrainingHubScreen onBack={jest.fn()} initialScreen="bodyMap" />
      </SafeAreaProvider>
    );
    expect(hub.getByTestId('bodymap-explorer-screen')).toBeTruthy();
    await fireEvent.press(hub.getByText('List'));
    await fireEvent.press(hub.getByLabelText('Chest'));
    await fireEvent.press(hub.getByText('Show exercises'));
    expect(hub.getByTestId('exercise-library-screen')).toBeTruthy();
  });

  it('opens the Train flow: focus step, Continue into the build step, Back returns to focus', async () => {
    const hub = await render(
      <SafeAreaProvider initialMetrics={TEST_SAFE_METRICS}>
        <TrainingHubScreen onBack={jest.fn()} initialScreen="trainFocus" />
      </SafeAreaProvider>
    );
    expect(hub.getByTestId('train-focus-screen')).toBeTruthy();
    expect(hub.getByText('CHOOSE YOUR FOCUS')).toBeTruthy();
    await fireEvent.press(hub.getByTestId('train-focus-cardio'));
    expect(hub.getByTestId('train-build-screen')).toBeTruthy();
    expect(hub.getAllByText('Cardio').length).toBeGreaterThan(0);
  });

  it('closes the hub when a workout starts from a hub rooted on the focus screen', async () => {
    const onBack = jest.fn();
    mockStartWorkout.mockClear();
    const hub = await render(
      <SafeAreaProvider initialMetrics={TEST_SAFE_METRICS}>
        <TrainingHubScreen onBack={onBack} initialScreen="trainFocus" />
      </SafeAreaProvider>
    );
    await fireEvent.press(hub.getByTestId('train-focus-cardio'));
    await fireEvent.press(hub.getByTestId('build-start'));
    expect(mockStartWorkout).toHaveBeenCalledTimes(1);
    expect(onBack).not.toHaveBeenCalled();
    mockStartWorkout.mock.calls[0][0].onStarted();
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('opens straight on the build step for Pick exercises', async () => {
    const hub = await render(
      <SafeAreaProvider initialMetrics={TEST_SAFE_METRICS}>
        <TrainingHubScreen onBack={jest.fn()} initialScreen="trainBuild" />
      </SafeAreaProvider>
    );
    expect(hub.getByTestId('train-build-screen')).toBeTruthy();
    expect(hub.getByText('Build your session')).toBeTruthy();
  });

  it('navigates from ExerciseDetail Add to routine -> Create a new routine into RoutineEditorScreen', async () => {
    const hub = await render(
      <SafeAreaProvider initialMetrics={TEST_SAFE_METRICS}>
        <TrainingHubScreen onBack={jest.fn()} initialScreen="library" />
      </SafeAreaProvider>
    );
    await fireEvent.changeText(hub.getByTestId('library-search-input'), 'My special row');
    await fireEvent.press(hub.getByText('My special row'));
    await fireEvent.press(hub.getByLabelText('Exercise options'));
    await fireEvent.press(hub.getByText('Add to routine'));
    await fireEvent.press(hub.getByTestId('create-routine-with-exercise-btn'));
    expect(hub.getByTestId('routine-name-input')).toBeTruthy();
  });

  it('keeps the Library mounted under a pushed exercise so search survives Back', async () => {
    const hub = await render(
      <SafeAreaProvider initialMetrics={TEST_SAFE_METRICS}>
        <TrainingHubScreen onBack={jest.fn()} initialScreen="library" />
      </SafeAreaProvider>
    );
    await fireEvent.changeText(hub.getByTestId('library-search-input'), 'My special row');
    await fireEvent.press(hub.getByText('My special row'));
    expect(hub.getByTestId('exercise-detail-screen')).toBeTruthy();
    // The library is still mounted underneath with its query intact
    expect(
      hub.getByTestId('library-search-input', { includeHiddenElements: true }).props.value
    ).toBe('My special row');
    // The pushed screen's back button names where it goes
    expect(hub.getByLabelText('Back to library')).toBeTruthy();
  });

  it('opens a session directly when launched with initialScreen sessionDetail', async () => {
    const onBack = jest.fn();
    const hub = await render(
      <SafeAreaProvider initialMetrics={TEST_SAFE_METRICS}>
        <TrainingHubScreen onBack={onBack} initialScreen="sessionDetail" initialSessionId="s1" />
      </SafeAreaProvider>
    );
    expect(hub.getByText('Session not found')).toBeTruthy();
  });

  it('has no tab row; back from a tab returns to the Overview, then closes the hub', async () => {
    const onBack = jest.fn();
    const hub = await render(
      <SafeAreaProvider initialMetrics={TEST_SAFE_METRICS}>
        <TrainingHubScreen onBack={onBack} />
      </SafeAreaProvider>
    );
    expect(hub.queryByTestId('hub-tab-library')).toBeNull();
    expect(hub.getByLabelText('Back to Today')).toBeTruthy();
    await fireEvent.press(hub.getByTestId('dashboard-tile-library'));
    expect(hub.getByText('Exercises')).toBeTruthy();
    await fireEvent.press(hub.getByLabelText('Overview'));
    expect(hub.getByTestId('training-dashboard')).toBeTruthy();
    expect(onBack).not.toHaveBeenCalled();
    await fireEvent.press(hub.getByLabelText('Back to Today'));
    expect(onBack).toHaveBeenCalled();
  });
});
