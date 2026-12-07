import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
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
      days: [
        { label: 'Push', exercises: ['bench-press'] },
        { label: 'Pull', exercises: ['barbell-row'] },
      ],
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

describe('TrainingDashboardScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockTraining = baseTraining();
  });

  it('shows one shared empty state with a primary start action and two secondary routes', async () => {
    const onNavigate = jest.fn();
    const screen = await renderScreen(onNavigate);

    expect(screen.getByTestId('dashboard-empty-state')).toBeTruthy();
    expect(screen.getByText('Start a workout')).toBeTruthy();
    await fireEvent.press(screen.getByText('Browse library'));
    expect(onNavigate).toHaveBeenCalledWith('library');
    await fireEvent.press(screen.getByText('Pick a program'));
    expect(onNavigate).toHaveBeenCalledWith('routines');
    // The tile grid that duplicated the section tabs, and its hardcoded count, are gone
    expect(screen.queryByText('302 verified')).toBeNull();
    expect(screen.queryByText('Analytics')).toBeNull();
  });

  it('formats recent sessions with human dates, durations and volume', async () => {
    mockTraining.sessions = [
      {
        id: 's1',
        name: 'Push day',
        date: '2026-12-04',
        startedAt: '2026-12-04T10:00:00.000Z',
        endedAt: '2026-12-04T11:15:00.000Z',
        durationSec: 4500,
        totalVolumeKg: 10500,
        prCount: 1,
        exercises: [],
      },
    ];
    const onNavigate = jest.fn();
    const screen = await renderScreen(onNavigate);

    expect(screen.getByText(/Fri 4 Dec/)).toBeTruthy();
    expect(screen.getByText(/1 h 15 min/)).toBeTruthy();
    expect(screen.getByText(/10\.5 t/)).toBeTruthy();
    expect(screen.queryByText(/2026-12-04/)).toBeNull();
    expect(screen.queryByText(/75:00/)).toBeNull();
    await fireEvent.press(screen.getByLabelText(/^Push day, /));
    expect(onNavigate).toHaveBeenCalledWith('sessionDetail', { sessionId: 's1' });
  });

  it('offers Undo after skipping today and restores the programme state', async () => {
    const active = {
      programId: 'p1',
      scheduleKind: 'rotation',
      weekdays: [],
      rotationIndex: 0,
      weekNumber: 1,
      startedAt: '2026-12-01T00:00:00.000Z',
    };
    mockTraining.activeProgram = active;
    const screen = await renderScreen();

    await fireEvent.press(screen.getByTestId('skip-today-btn'));
    expect(mockSkip).toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('undo-toast-undo'));
    expect(mockActivate).toHaveBeenCalledWith(active);
  });

  it('lists the next scheduled days under Upcoming', async () => {
    mockTraining.activeProgram = {
      programId: 'p1',
      scheduleKind: 'rotation',
      weekdays: [],
      rotationIndex: 0,
      weekNumber: 1,
      startedAt: '2026-12-01T00:00:00.000Z',
    };
    const screen = await renderScreen();
    expect(screen.getByTestId('dashboard-upcoming')).toBeTruthy();
    expect(screen.getByText('Pull')).toBeTruthy();
  });
});
