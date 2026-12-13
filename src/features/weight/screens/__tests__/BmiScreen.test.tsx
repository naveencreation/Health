import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { BmiScreen } from '../BmiScreen';

jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('../../components/BmiSection', () => {
  const { Text } = require('react-native');
  return { BmiSection: () => <Text testID="bmi-section-mock">section</Text> };
});

describe('BmiScreen', () => {
  it('renders the title and the BMI section', async () => {
    const screen = await render(<BmiScreen onBack={jest.fn()} />);
    expect(screen.getByText('BMI')).toBeTruthy();
    expect(screen.getByTestId('bmi-section-mock')).toBeTruthy();
  });

  it('calls onBack from the back button', async () => {
    const onBack = jest.fn();
    const screen = await render(<BmiScreen onBack={onBack} />);
    await fireEvent.press(screen.getByLabelText('Back'));
    expect(onBack).toHaveBeenCalledTimes(1);
  });
});
