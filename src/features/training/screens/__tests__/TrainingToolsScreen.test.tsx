import React from 'react';
import { StyleSheet } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { Colors } from '@/theme/colors';
import { TrainingToolsScreen } from '../TrainingToolsScreen';

let mockWeightUnit: 'kg' | 'lbs' = 'kg';

jest.mock('@expo/vector-icons', () => ({
  Ionicons: () => null,
}));

jest.mock('@/context', () => ({
  useGoals: () => ({ userGoals: { weightUnit: mockWeightUnit } }),
}));

jest.mock('../../hooks/useTraining', () => ({
  useTraining: () => ({
    activeGym: {
      id: 'gym_1',
      name: 'Commercial Gym',
      barKg: 20,
      platesPairs: { '25': 2, '20': 2, '10': 2, '5': 2, '2.5': 2, '1.25': 2 },
    },
    settings: { weightStepKg: 2.5, weightStepLb: 5 },
  }),
}));

describe('TrainingToolsScreen', () => {
  beforeEach(() => {
    mockWeightUnit = 'kg';
  });

  it('computes 1RM and switches to Barbell Plates calculator', async () => {
    const { getByText, getByTestId } = await render(<TrainingToolsScreen onBack={jest.fn()} />);

    // Plates is the first (default) tab
    expect(getByText(/Loaded total:/)).toBeTruthy();
    await fireEvent.press(getByText('1RM'));
    await fireEvent.changeText(getByTestId('tools-weight-input'), '100');
    await fireEvent.changeText(getByTestId('tools-reps-input'), '5');
    // 100 * (1 + 5/30) = 116.7 kg
    expect(getByText('116.7 kg')).toBeTruthy();

    await fireEvent.press(getByText('Plates'));
    expect(getByText(/Loaded total: 100 kg/)).toBeTruthy();
  });

  it('uses optional RPE for 1RM and returns to Epley when cleared', async () => {
    const { getByTestId, getByText } = await render(<TrainingToolsScreen onBack={jest.fn()} />);
    await fireEvent.press(getByText('1RM'));
    await fireEvent.changeText(getByTestId('tools-weight-input'), '100');
    await fireEvent.changeText(getByTestId('tools-reps-input'), '5');
    await fireEvent.changeText(getByTestId('tools-optional-rpe-input'), '8');
    // 5 reps at RPE 8 is 81.1% of 1RM.
    expect(getByText('123.3 kg')).toBeTruthy();
    expect(getByText('Estimated 1-Rep Max (RPE-adjusted)')).toBeTruthy();
    await fireEvent.changeText(getByTestId('tools-optional-rpe-input'), '');
    expect(getByText('116.7 kg')).toBeTruthy();
    await fireEvent.changeText(getByTestId('tools-optional-rpe-input'), '6');
    const msg = getByText('Enter an RPE from 6.5 to 10 in 0.5 steps.');
    expect(StyleSheet.flatten(msg.props.style).color).toBe(Colors.error);
  });

  it('calculates target load from an entered 1RM, reps and RPE and rejects invalid inputs', async () => {
    const { getByText, getByTestId, queryByTestId } = await render(
      <TrainingToolsScreen onBack={jest.fn()} />
    );
    await fireEvent.press(getByText('RPE load'));
    await fireEvent.changeText(getByTestId('tools-weight-input'), '100');
    await fireEvent.changeText(getByTestId('tools-target-reps-input'), '5');
    await fireEvent.changeText(getByTestId('tools-target-rpe-input'), '8');
    // 81.1 kg rounded to the configured 2.5 kg increment.
    expect(getByTestId('tools-target-load').props.children).toEqual([80, ' kg']);
    await fireEvent.changeText(getByTestId('tools-target-reps-input'), '13');
    expect(queryByTestId('tools-target-load')).toBeNull();
    expect(getByText('Enter a whole number from 1 to 12.')).toBeTruthy();
    await fireEvent.changeText(getByTestId('tools-target-reps-input'), '5');
    await fireEvent.changeText(getByTestId('tools-target-rpe-input'), '8.2');
    expect(queryByTestId('tools-target-load')).toBeNull();
  });

  it('supports global lbs unit across 1RM, %1RM table, Plates, Warm-up, and RPE load', async () => {
    mockWeightUnit = 'lbs';
    const { getByText, getByTestId } = await render(<TrainingToolsScreen onBack={jest.fn()} />);

    await fireEvent.press(getByText('1RM'));
    expect(getByText('Working weight (lbs)')).toBeTruthy();
    await fireEvent.changeText(getByTestId('tools-weight-input'), '225');
    await fireEvent.changeText(getByTestId('tools-reps-input'), '5');
    // 225 * (1 + 5/30) = 262.5 lbs
    expect(getByText('262.5 lbs')).toBeTruthy();

    await fireEvent.press(getByText('Plates'));
    expect(getByText(/Loaded total:.*lbs/)).toBeTruthy();

    await fireEvent.press(getByText('Warm-up'));
    expect(getByText(/40% warm-up/)).toBeTruthy();

    await fireEvent.press(getByText('RPE load'));
    await fireEvent.changeText(getByTestId('tools-weight-input'), '225');
    await fireEvent.changeText(getByTestId('tools-target-reps-input'), '5');
    await fireEvent.changeText(getByTestId('tools-target-rpe-input'), '8');
    // 225 * 0.786? Wait: 5 reps @ RPE 8 in RTS table is 81.1% -> 182.475 -> rounded to 5 lb step = 180 lbs
    expect(getByTestId('tools-target-load').props.children).toEqual([180, ' lbs']);
  });
});
