import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { RoutinesProgramsScreen } from '../RoutinesProgramsScreen';

jest.mock('@expo/vector-icons', () => ({
  Ionicons: () => null,
}));

jest.mock('@/navigation/OverlayContext', () => ({
  useBackHandler: jest.fn(),
}));

const mockActivateProgram = jest.fn();

jest.mock('../../hooks/useTraining', () => {
  const { PROGRAM_TEMPLATES } = require('../../data/programTemplates');
  return {
    useTraining: () => ({
      routines: [
        {
          id: 'rtn_1',
          name: 'Upper A',
          archived: false,
          exercises: [{ exerciseId: 'bench-press', sets: 3, repMin: 8, repMax: 12 }],
          updatedAt: '2026-12-06T08:00:00.000Z',
        },
      ],
      programs: PROGRAM_TEMPLATES,
      activeProgram: null,
      customExercises: [],
      saveRoutine: jest.fn(),
      activateProgram: mockActivateProgram,
    }),
  };
});

const mockStartFromRoutine = jest.fn();
jest.mock('../../hooks/useTrainingSession', () => ({
  useTrainingSession: () => ({
    startFromRoutine: mockStartFromRoutine,
  }),
}));

const TEST_SAFE_METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

describe('RoutinesProgramsScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('lists routines and switches cleanly to built-in 6 training programs', async () => {
    const onOpenProgram = jest.fn();
    const { getByText, getByTestId } = await render(
      <SafeAreaProvider initialMetrics={TEST_SAFE_METRICS}>
        <RoutinesProgramsScreen
          onBack={jest.fn()}
          onCreateRoutine={jest.fn()}
          onEditRoutine={jest.fn()}
          onOpenProgram={onOpenProgram}
        />
      </SafeAreaProvider>
    );

    expect(getByText('Upper A')).toBeTruthy();
    await fireEvent.press(getByTestId('start-routine-rtn_1'));
    expect(mockStartFromRoutine).toHaveBeenCalled();

    await fireEvent.press(getByText('Programs (6)'));
    expect(getByText('Full Body Beginner')).toBeTruthy();
    await fireEvent.press(getByTestId('program-card-prog_ul'));
    expect(onOpenProgram).toHaveBeenCalledWith(expect.objectContaining({ id: 'prog_ul' }));
  });

  it('assigns custom routines directly to weekdays via routineWeekdays', async () => {
    const { getByTestId } = await render(
      <SafeAreaProvider initialMetrics={TEST_SAFE_METRICS}>
        <RoutinesProgramsScreen
          onBack={jest.fn()}
          onCreateRoutine={jest.fn()}
          onEditRoutine={jest.fn()}
          onOpenProgram={jest.fn()}
        />
      </SafeAreaProvider>
    );

    await fireEvent.press(getByTestId('weekly-schedule-btn'));
    await fireEvent.press(getByTestId('schedule-day-1-rtn_1'));
    await fireEvent.press(getByTestId('save-weekly-schedule-btn'));

    expect(mockActivateProgram).toHaveBeenCalledWith(
      expect.objectContaining({
        scheduleKind: 'weekdays',
        weekdays: [1],
        routineWeekdays: { '1': 'rtn_1' },
      })
    );
  });
});
