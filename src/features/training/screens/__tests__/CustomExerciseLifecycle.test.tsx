import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { CustomExerciseScreen } from '../CustomExerciseScreen';
import { ExerciseDetailScreen } from '../ExerciseDetailScreen';
import { ExerciseDefinition } from '../../types/training.types';

const TEST_SAFE_METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

const renderSafe = (ui: React.ReactElement) =>
  render(<SafeAreaProvider initialMetrics={TEST_SAFE_METRICS}>{ui}</SafeAreaProvider>);

const mockSave = jest.fn();
const mockSetOverride = jest.fn();
const custom: ExerciseDefinition = {
  id: 'custom-one',
  slug: 'custom',
  name: 'My row',
  exerciseType: 'weight_reps',
  equipment: 'Dumbbell',
  primaryMuscle: 'upper-back',
  secondaryMuscles: ['biceps'],
  level: 'Intermediate',
  isCompound: true,
  defaultRestSec: 120,
  met: 5,
  aliases: ['row alias'],
  steps: ['Pull the handle.'],
  cues: ['Keep still.'],
  bwFactor: 0.7,
  isCustom: true,
  archived: true,
};

jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('@/context', () => ({
  useGoals: () => ({ userGoals: { weightUnit: 'kg', currentWeightKg: 70 } }),
}));
jest.mock('../../components/ExerciseArt', () => ({ ExerciseArt: () => null }));
jest.mock('../../components/BodyMap', () => ({ BodyMap: () => null }));
jest.mock('@/utils/haptics', () => ({
  haptics: { success: () => Promise.resolve(), error: () => Promise.resolve() },
}));
jest.mock('../../hooks/useTraining', () => ({
  useTraining: () => ({
    customExercises: [custom],
    sessions: [],
    exerciseOverrides: {},
    settings: { bodyMapSex: 'male', defaultRestCompoundSec: 120, defaultRestIsolationSec: 90 },
    saveCustomExercise: mockSave,
    setExerciseOverride: mockSetOverride,
  }),
}));

describe('custom exercise lifecycle', () => {
  beforeEach(() => {
    mockSave.mockClear();
    mockSetOverride.mockClear();
  });

  it('edits the existing exercise without discarding its archive state and metadata', async () => {
    const back = jest.fn();
    const screen = await render(<CustomExerciseScreen initialExercise={custom} onBack={back} />);
    await fireEvent.changeText(screen.getByTestId('custom-ex-name-input'), 'My updated row');
    await fireEvent.press(screen.getByTestId('custom-ex-save-btn'));
    expect(mockSave).toHaveBeenCalledWith(
      expect.objectContaining({
        id: custom.id,
        name: 'My updated row',
        archived: true,
        aliases: custom.aliases,
        cues: custom.cues,
        secondaryMuscles: custom.secondaryMuscles,
        bwFactor: 0.7,
      })
    );
    expect(back).toHaveBeenCalled();
  });

  it('opens editing and restores an archived exercise through the normal save path', async () => {
    const edit = jest.fn();
    const screen = await renderSafe(
      <ExerciseDetailScreen exerciseId={custom.id} onBack={jest.fn()} onEditCustomExercise={edit} />
    );
    await fireEvent.press(screen.getByLabelText('Exercise options'));
    await fireEvent.press(screen.getByText('Edit exercise'));
    expect(edit).toHaveBeenCalledWith(custom);
    await fireEvent.press(screen.getByLabelText('Exercise options'));
    await fireEvent.press(screen.getByText('Restore exercise'));
    expect(mockSave).toHaveBeenCalledWith(
      expect.objectContaining({ id: custom.id, archived: false })
    );
  });

  it('hides a built-in exercise through its synced user override', async () => {
    const screen = await renderSafe(
      <ExerciseDetailScreen exerciseId="bench-press" onBack={jest.fn()} />
    );
    await fireEvent.press(screen.getByLabelText('Exercise options'));
    await fireEvent.press(screen.getByText('Hide exercise'));
    expect(mockSetOverride).toHaveBeenCalledWith('bench-press', { hidden: true });
  });
});
