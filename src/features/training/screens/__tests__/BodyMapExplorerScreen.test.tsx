import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { BodyMapExplorerScreen } from '../BodyMapExplorerScreen';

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

const mockUpdateSettings = jest.fn();

jest.mock('../../hooks/useTraining', () => ({
  useTraining: () => ({
    customExercises: [],
    activeGym: {
      id: 'gym_1',
      name: 'Commercial Gym',
      equipment: ['Barbell', 'Dumbbell', 'Cable', 'Machine', 'Kettlebell', 'Bodyweight', 'Cardio'],
    },
    settings: {
      bodyMapSex: 'male',
    },
    updateSettings: mockUpdateSettings,
  }),
}));

describe('BodyMapExplorerScreen', () => {
  it('supports accessible muscle checklist toggle and launches filtered exercise browse', async () => {
    const onShowExercises = jest.fn();
    const { getByText, getByLabelText } = await render(
      <BodyMapExplorerScreen onBack={jest.fn()} onShowExercises={onShowExercises} />
    );

    await fireEvent.press(getByText('List'));
    await fireEvent.press(getByLabelText('Chest'));
    await fireEvent.press(getByLabelText('Biceps'));
    await fireEvent.press(getByText('Show exercises'));

    expect(onShowExercises).toHaveBeenCalledWith(['chest', 'biceps'], { myGymOnly: true });
  });

  it('allows toggling My gym filter off before showing exercises', async () => {
    const onShowExercises = jest.fn();
    const { getByText, getByTestId, getByLabelText } = await render(
      <BodyMapExplorerScreen onBack={jest.fn()} onShowExercises={onShowExercises} />
    );

    // Nothing is preselected, so the CTA starts disabled
    expect(getByText('Pick one or more muscles')).toBeTruthy();
    await fireEvent.press(getByText('List'));
    await fireEvent.press(getByLabelText('Chest'));
    expect(getByText('Filtered by Commercial Gym')).toBeTruthy();
    await fireEvent.press(getByTestId('bodymap-my-gym-chip'));
    expect(getByText('All equipment')).toBeTruthy();

    await fireEvent.press(getByText('Show exercises'));
    expect(onShowExercises).toHaveBeenCalledWith(['chest'], { myGymOnly: false });
  });
});
