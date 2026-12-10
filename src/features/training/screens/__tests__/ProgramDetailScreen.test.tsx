import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { PROGRAM_TEMPLATES } from '../../data/programTemplates';
import { ProgramDetailScreen } from '../ProgramDetailScreen';

jest.mock('@expo/vector-icons', () => ({
  Ionicons: () => null,
}));

jest.mock('@/navigation/OverlayContext', () => ({
  useBackHandler: jest.fn(),
}));

const mockActivateProgram = jest.fn();
const mockSaveRoutine = jest.fn();
const mockSkipToday = jest.fn();
const mockStartFromTodayPlan = jest.fn();

let mockActiveProgram: any = null;
let mockRoutines: any[] = [];

jest.mock('../../hooks/useTraining', () => {
  const { PROGRAM_TEMPLATES: templates } = require('../../data/programTemplates');
  return {
    useTraining: () => ({
      programs: templates,
      routines: mockRoutines,
      activeProgram: mockActiveProgram,
      customExercises: [],
      activateProgram: mockActivateProgram,
      skipTodayProgramDay: mockSkipToday,
      saveRoutine: mockSaveRoutine,
    }),
  };
});

jest.mock('../../hooks/useTrainingSession', () => ({
  useTrainingSession: () => ({
    startFromTodayPlan: mockStartFromTodayPlan,
  }),
}));

const TEST_SAFE_METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

describe('ProgramDetailScreen', () => {
  const ppl = PROGRAM_TEMPLATES.find(p => p.id === 'prog_ppl')!;
  const linear5x5 = PROGRAM_TEMPLATES.find(p => p.id === 'prog_5x5')!;

  beforeEach(() => {
    jest.clearAllMocks();
    mockActiveProgram = null;
    mockRoutines = [];
  });

  it('activates a program directly when no other program is active', async () => {
    const { getByTestId } = await render(
      <SafeAreaProvider initialMetrics={TEST_SAFE_METRICS}>
        <ProgramDetailScreen program={ppl} onBack={jest.fn()} />
      </SafeAreaProvider>
    );

    await fireEvent.press(getByTestId('activate-program-btn'));
    expect(mockActivateProgram).toHaveBeenCalledWith(
      expect.objectContaining({
        programId: 'prog_ppl',
        scheduleKind: 'weekdays',
      })
    );
  });

  it('converts split days into saved routines on demand', async () => {
    const { getByTestId, getByLabelText } = await render(
      <SafeAreaProvider initialMetrics={TEST_SAFE_METRICS}>
        <ProgramDetailScreen program={ppl} onBack={jest.fn()} />
      </SafeAreaProvider>
    );

    await fireEvent.press(getByLabelText('Plan options'));
    await fireEvent.press(getByTestId('convert-program-routines-btn'));
    expect(mockSaveRoutine).toHaveBeenCalledTimes(ppl.days.length);
    expect(mockSaveRoutine).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Push · Pull · Legs · Push Day',
        archived: false,
      })
    );
    expect(getByTestId('convert-program-feedback')).toBeTruthy();
  });

  it('offers saving prior program days into routines when switching active programs', async () => {
    mockActiveProgram = {
      programId: 'prog_5x5',
      scheduleKind: 'rotation',
      weekdays: [],
      rotationIndex: 0,
      weekNumber: 1,
      startedAt: '2026-12-01T08:00:00.000Z',
    };

    const { getByTestId } = await render(
      <SafeAreaProvider initialMetrics={TEST_SAFE_METRICS}>
        <ProgramDetailScreen program={ppl} onBack={jest.fn()} />
      </SafeAreaProvider>
    );

    await fireEvent.press(getByTestId('activate-program-btn'));
    expect(getByTestId('switch-program-sheet')).toBeTruthy();

    await fireEvent.press(getByTestId('convert-and-switch-btn'));
    expect(mockSaveRoutine).toHaveBeenCalledTimes(linear5x5.days.length);
    expect(mockSaveRoutine).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Beginner Strength 5×5 · Workout A',
      })
    );
    expect(mockActivateProgram).toHaveBeenCalledWith(
      expect.objectContaining({ programId: 'prog_ppl' })
    );
  });

  it('offers saving split days into routines when deactivating the active program', async () => {
    mockActiveProgram = {
      programId: 'prog_ppl',
      scheduleKind: 'weekdays',
      weekdays: [1, 3, 5],
      rotationIndex: 0,
      weekNumber: 1,
      startedAt: '2026-12-01T08:00:00.000Z',
    };

    const { getByTestId, getByLabelText } = await render(
      <SafeAreaProvider initialMetrics={TEST_SAFE_METRICS}>
        <ProgramDetailScreen program={ppl} onBack={jest.fn()} />
      </SafeAreaProvider>
    );

    await fireEvent.press(getByLabelText('Plan options'));
    await fireEvent.press(getByTestId('deactivate-program-btn'));
    expect(getByTestId('deactivate-program-sheet')).toBeTruthy();

    await fireEvent.press(getByTestId('convert-and-deactivate-btn'));
    expect(mockSaveRoutine).toHaveBeenCalledTimes(ppl.days.length);
    expect(mockActivateProgram).toHaveBeenCalledWith(null);
  });
});
