import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { GymProfileEditorScreen } from '../GymProfileEditorScreen';

const mockSave = jest.fn();
const mockSetActive = jest.fn();
const mockGym = {
  id: 'gym1',
  name: 'Garage',
  preset: 'Custom',
  equipment: ['Barbell', 'Dumbbell'],
  barKg: 20,
  availableBarsKg: [20, 15],
  platesPairs: { '20': 2 },
  dumbbellMinKg: 2,
  dumbbellMaxKg: 30,
  dumbbellStepKg: 2,
  machineStepKg: 5,
  machineStepsKg: { 'Cable station': 2.5 },
  updatedAt: '2026-01-01',
};

let mockWeightUnit: 'kg' | 'lbs' = 'kg';
jest.mock('@/context', () => ({
  useGoals: () => ({ userGoals: { weightUnit: mockWeightUnit } }),
}));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('../../hooks/useTraining', () => ({
  useTraining: () => ({
    gymProfiles: [mockGym],
    saveGymProfile: mockSave,
    setActiveGymId: mockSetActive,
  }),
}));

describe('GymProfileEditorScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockWeightUnit = 'kg';
  });

  it('preserves available bars and saves edited dumbbell and named machine increments', async () => {
    const onBack = jest.fn();
    const view = await render(<GymProfileEditorScreen gymId="gym1" onBack={onBack} />);
    await fireEvent.changeText(view.getByLabelText('Minimum dumbbell weight'), '4');
    await fireEvent.changeText(view.getByLabelText('Maximum dumbbell weight'), '50');
    await fireEvent.changeText(view.getByLabelText('Dumbbell increment'), '2.5');
    await fireEvent.press(view.getByTestId('gym-bar-15'));
    await fireEvent.press(view.getByTestId('gym-bar-10'));
    await fireEvent.changeText(view.getByLabelText('Machine increment 1'), '1.25');
    await fireEvent.press(view.getByText('Add machine type'));
    await fireEvent.changeText(view.getByLabelText('Machine type 2'), 'Leg press');
    await fireEvent.changeText(view.getByLabelText('Machine increment 2'), '5');
    await fireEvent.press(view.getByText('Save Gym Profile'));
    expect(mockSave).toHaveBeenCalledWith(
      expect.objectContaining({
        availableBarsKg: [20, 10],
        dumbbellMinKg: 4,
        dumbbellMaxKg: 50,
        dumbbellStepKg: 2.5,
        machineStepsKg: { 'Cable station': 1.25, 'Leg press': 5 },
      })
    );
    expect(onBack).toHaveBeenCalled();
  });

  it('prevents saving invalid ranges and duplicate machine types', async () => {
    const view = await render(<GymProfileEditorScreen gymId="gym1" onBack={jest.fn()} />);
    await fireEvent.changeText(view.getByLabelText('Maximum dumbbell weight'), '1');
    await fireEvent.press(view.getByText('Save Gym Profile'));
    expect(mockSave).not.toHaveBeenCalled();
    await fireEvent.changeText(view.getByLabelText('Maximum dumbbell weight'), '30');
    await fireEvent.press(view.getByText('Add machine type'));
    await fireEvent.changeText(view.getByLabelText('Machine type 2'), 'cable station');
    await fireEvent.press(view.getByText('Save Gym Profile'));
    expect(mockSave).not.toHaveBeenCalled();
    expect(view.getByText('Enter unique machine types and positive increments.')).toBeTruthy();
  });

  it('requires an available bar when barbell equipment is enabled', async () => {
    const view = await render(<GymProfileEditorScreen gymId="gym1" onBack={jest.fn()} />);
    await fireEvent.press(view.getByTestId('gym-bar-20'));
    await fireEvent.press(view.getByTestId('gym-bar-15'));
    expect(view.getByText('Choose at least one available bar.')).toBeTruthy();
    await fireEvent.press(view.getByText('Save Gym Profile'));
    expect(mockSave).not.toHaveBeenCalled();
  });

  it('adds arbitrary custom barbell weights, selects as default bar, and allows removing them', async () => {
    const onBack = jest.fn();
    const view = await render(<GymProfileEditorScreen gymId="gym1" onBack={onBack} />);

    // Reject invalid bar weight
    await fireEvent.changeText(view.getByTestId('custom-bar-input'), '0');
    await fireEvent.press(view.getByTestId('add-bar-pill'));
    expect(view.getByText('Enter a bar weight between 0.5 and 100 kg.')).toBeTruthy();

    // Add valid custom bar weights
    await fireEvent.changeText(view.getByTestId('custom-bar-input'), '25');
    await fireEvent.press(view.getByTestId('add-bar-pill'));
    expect(view.getByTestId('gym-bar-25')).toBeTruthy();

    await fireEvent.changeText(view.getByTestId('custom-bar-input'), '7.5');
    await fireEvent.press(view.getByTestId('add-bar-pill'));
    expect(view.getByTestId('gym-bar-7.5')).toBeTruthy();

    // Remove 7.5 kg custom bar
    await fireEvent.press(view.getByTestId('gym-bar-7.5'));
    expect(view.queryByTestId('gym-bar-7.5')).toBeNull();

    // Select 25 kg as default bar in SegmentedControl
    await fireEvent.press(view.getByRole('tab', { name: '25 kg' }));

    await fireEvent.press(view.getByText('Save Gym Profile'));
    expect(mockSave).toHaveBeenCalledWith(
      expect.objectContaining({
        barKg: 25,
        availableBarsKg: [20, 15, 25],
      })
    );
    expect(onBack).toHaveBeenCalled();
  });

  it('shows weights in lb and still stores kilograms', async () => {
    mockWeightUnit = 'lbs';
    const view = await render(<GymProfileEditorScreen gymId="gym1" onBack={jest.fn()} />);
    // 20 kg bar shows as 44.1 lb; the dumbbell step 2 kg shows as 4.4 lb
    expect(view.getAllByText('44.1 lb').length).toBeGreaterThan(0);
    expect(view.getByLabelText('Dumbbell increment').props.value).toBe('4.4');
    await fireEvent.changeText(view.getByLabelText('Minimum dumbbell weight'), '11.02');
    await fireEvent.press(view.getByText('Save Gym Profile'));
    expect(mockSave).toHaveBeenCalledWith(
      expect.objectContaining({ dumbbellMinKg: 5, barKg: 20, availableBarsKg: [20, 15] })
    );
  });

  it('keeps exact kg values for fields left untouched in lb mode (no round-trip drift)', async () => {
    mockWeightUnit = 'lbs';
    mockGym.dumbbellStepKg = 2.5;
    mockGym.machineStepsKg = { 'Cable station': 2.5 };
    try {
      const view = await render(<GymProfileEditorScreen gymId="gym1" onBack={jest.fn()} />);
      await fireEvent.changeText(view.getByLabelText('Minimum dumbbell weight'), '11.02');
      await fireEvent.press(view.getByText('Save Gym Profile'));
      expect(mockSave).toHaveBeenCalledWith(
        expect.objectContaining({
          dumbbellMinKg: 5,
          dumbbellStepKg: 2.5,
          machineStepsKg: { 'Cable station': 2.5 },
        })
      );
    } finally {
      mockGym.dumbbellStepKg = 2;
    }
  });

  it('stops adding machine types at 30', async () => {
    const view = await render(<GymProfileEditorScreen gymId="gym1" onBack={jest.fn()} />);
    for (let i = 0; i < 29; i++) {
      await fireEvent.press(view.getByText('Add machine type'));
    }
    expect(view.queryByText('Add machine type')).toBeNull();
    expect(view.getByText('A gym can have up to 30 machine types.')).toBeTruthy();
  }, 60000);
});
