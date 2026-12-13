import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { BmiSummaryRow } from '../BmiSummaryRow';

jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

let mockWeight: any;
jest.mock('../../hooks/useWeight', () => ({ useWeight: () => mockWeight }));

describe('BmiSummaryRow', () => {
  it('shows the value and category and opens on press', async () => {
    mockWeight = { bmi: 23.64, bmiCategory: { name: 'Normal', color: '#22C55E' } };
    const onPress = jest.fn();
    const screen = await render(<BmiSummaryRow onPress={onPress} />);

    expect(screen.getByText('BMI')).toBeTruthy();
    expect(screen.getByText('23.6')).toBeTruthy();
    expect(screen.getByText('Normal')).toBeTruthy();
    const row = screen.getByLabelText('BMI 23.6, Normal. Opens BMI details');
    await fireEvent.press(row);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('shows the empty state and still opens when height is missing', async () => {
    mockWeight = { bmi: null, bmiCategory: null };
    const onPress = jest.fn();
    const screen = await render(<BmiSummaryRow onPress={onPress} />);

    expect(screen.getByText('Add your height to see it')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('bmi-summary-row'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
