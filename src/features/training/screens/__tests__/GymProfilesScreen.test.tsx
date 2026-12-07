import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';

jest.mock('@/context', () => ({
  useAuth: () => ({ currentUser: null }),
  useDailyLog: () => ({
    dailyLogs: {},
    upsertTrainingActivity: jest.fn(),
    removeTrainingActivity: jest.fn(),
  }),
  useGoals: () => ({ userGoals: { weightUnit: 'kg', currentWeightKg: 72 } }),
  useHealth: () => ({}),
}));
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import { buildDefaultGymProfiles } from '../../context/TrainingContext';
import { GymProfilesScreen } from '../GymProfilesScreen';

const mockSetActiveGymId = jest.fn();
const mockDeleteGymProfile = jest.fn();
let mockProfiles = buildDefaultGymProfiles();

jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('../../hooks/useTraining', () => ({
  useTraining: () => ({
    gymProfiles: mockProfiles,
    activeGym: mockProfiles[0],
    setActiveGymId: mockSetActiveGymId,
    deleteGymProfile: mockDeleteGymProfile,
  }),
}));

describe('GymProfilesScreen presets', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockProfiles = buildDefaultGymProfiles();
  });

  it('provides Commercial gym, Home: dumbbells, and Bodyweight only default presets', () => {
    expect(mockProfiles.map(p => p.preset)).toEqual([
      'Commercial gym',
      'Home: dumbbells',
      'Bodyweight only',
    ]);
    expect(mockProfiles[0].equipment).toContain('Barbell');
    expect(mockProfiles[1].equipment).toEqual(['Dumbbell', 'Bodyweight']);
    expect(mockProfiles[2].equipment).toEqual(['Bodyweight', 'Cardio']);
    expect(mockProfiles[2].availableBarsKg).toEqual([]);
  });

  it('renders all three preset gym profiles and supports switching active, editing, and creating', async () => {
    const onCreateGym = jest.fn();
    const onEditGym = jest.fn();
    const view = await render(
      <GymProfilesScreen onBack={jest.fn()} onCreateGym={onCreateGym} onEditGym={onEditGym} />
    );

    expect(view.getByText('Commercial Gym')).toBeTruthy();
    expect(view.getByText('Home · Dumbbells')).toBeTruthy();
    expect(view.getByText('Bodyweight Only')).toBeTruthy();
    expect(view.getByText('Commercial gym')).toBeTruthy();
    expect(view.getByText('Home: dumbbells')).toBeTruthy();
    expect(view.getByText('Bodyweight only')).toBeTruthy();
    expect(view.getByText('ACTIVE')).toBeTruthy();

    await fireEvent.press(view.getByText('Home · Dumbbells'));
    expect(mockSetActiveGymId).toHaveBeenCalledWith('gym_home_db');

    await fireEvent.press(view.getAllByText('Edit Equipment & Plates')[1]);
    expect(onEditGym).toHaveBeenCalledWith('gym_home_db');

    await fireEvent.press(view.getByTestId('new-gym-btn'));
    expect(onCreateGym).toHaveBeenCalled();
  });

  it('asks for confirmation before deleting a gym and shows the bar in the user unit', async () => {
    const view = await render(
      <GymProfilesScreen onBack={jest.fn()} onCreateGym={jest.fn()} onEditGym={jest.fn()} />
    );
    expect(view.getAllByText(/Bar 20 kg/).length).toBeGreaterThan(0);
    await fireEvent.press(view.getByLabelText('Delete Commercial Gym'));
    expect(mockDeleteGymProfile).not.toHaveBeenCalled();
    expect(view.getByText('Delete this gym?')).toBeTruthy();
    await fireEvent.press(view.getByText('Delete gym'));
    expect(mockDeleteGymProfile).toHaveBeenCalledWith('gym_commercial');
  });
});
