import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { RoutinesProgramsScreen } from '../RoutinesProgramsScreen';

jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('@/navigation/OverlayContext', () => ({ useBackHandler: jest.fn() }));
jest.mock('../../hooks/useStartWorkout', () => ({ useStartWorkout: () => ({ start: jest.fn() }) }));

const mockSaveRoutine = jest.fn();
const mockDeleteRoutine = jest.fn();
jest.mock('../../hooks/useTraining', () => ({
  useTraining: () => ({
    routines: [
      {
        id: 'rtn_1',
        name: 'Upper A',
        archived: false,
        lastDoneAt: '2026-12-04T09:30:00.000Z',
        exercises: [{ exerciseId: 'bench-press', sets: 3, repMin: 8, repMax: 12 }],
        updatedAt: '2026-12-06T08:00:00.000Z',
      },
    ],
    programs: [],
    activeProgram: null,
    customExercises: [],
    saveRoutine: mockSaveRoutine,
    deleteRoutine: mockDeleteRoutine,
    activateProgram: jest.fn(),
  }),
}));

const METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

const renderScreen = (onEditRoutine = jest.fn()) =>
  render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <RoutinesProgramsScreen
        hideHeader
        onBack={jest.fn()}
        onCreateRoutine={jest.fn()}
        onEditRoutine={onEditRoutine}
        onOpenProgram={jest.fn()}
      />
    </SafeAreaProvider>
  );

describe('RoutinesProgramsScreen routine menu', () => {
  beforeEach(() => jest.clearAllMocks());

  it('keeps Edit, Duplicate, Archive and Delete inside one labelled menu', async () => {
    const onEdit = jest.fn();
    const screen = await renderScreen(onEdit);
    expect(screen.queryByText('Duplicate')).toBeNull();
    expect(screen.getByText(/Last done Fri 4 Dec/)).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('More actions for Upper A'));
    for (const label of ['Edit', 'Duplicate', 'Archive', 'Delete']) {
      expect(screen.getByLabelText(label)).toBeTruthy();
    }
    await fireEvent.press(screen.getByTestId('edit-routine-rtn_1'));
    expect(onEdit).toHaveBeenCalledWith('rtn_1');
  });

  it('confirms before archiving and before deleting', async () => {
    const screen = await renderScreen();

    await fireEvent.press(screen.getByLabelText('More actions for Upper A'));
    await fireEvent.press(screen.getByTestId('archive-routine-rtn_1'));
    expect(screen.getByText('Archive routine?')).toBeTruthy();
    expect(mockSaveRoutine).not.toHaveBeenCalled();
    // The menu row can linger while its sheet animates out; the dialog button is the last match
    await fireEvent.press(screen.getAllByText('Archive').at(-1)!);
    expect(mockSaveRoutine).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'rtn_1', archived: true })
    );

    await fireEvent.press(screen.getByLabelText('More actions for Upper A'));
    await fireEvent.press(screen.getByTestId('delete-routine-rtn_1'));
    expect(screen.getByText('Delete routine?')).toBeTruthy();
    expect(mockDeleteRoutine).not.toHaveBeenCalled();
    await fireEvent.press(screen.getAllByText('Delete').at(-1)!);
    expect(mockDeleteRoutine).toHaveBeenCalledWith('rtn_1');
  });
});
