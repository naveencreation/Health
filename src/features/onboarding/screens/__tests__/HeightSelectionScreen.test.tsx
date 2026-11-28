import React from 'react';
import { render, fireEvent, act } from '@testing-library/react-native';
import { HeightSelectionScreen } from '../HeightSelectionScreen';

jest.mock('@expo/vector-icons', () => ({ Ionicons: 'Ionicons' }));

jest.mock('@/utils/haptics', () => ({
  haptics: {
    selection: jest.fn(),
  },
}));

const press = async (el: unknown) => {
  await act(async () => {
    fireEvent.press(el as never);
  });
};

describe('HeightSelectionScreen', () => {
  it('renders the cm wheel at 170 with the ft/in conversion', async () => {
    const { getByText, getByTestId, queryByTestId } = await render(
      <HeightSelectionScreen initialHeightCm={170} />
    );

    expect(getByText('How tall are you?')).toBeTruthy();
    expect(getByTestId('height-wheel-cm')).toBeTruthy();
    expect(queryByTestId('height-wheel-ft')).toBeNull();
    expect(getByText('That’s 5 ft 7 in')).toBeTruthy();
  });

  it('switches to ft/in wheels and shows cm', async () => {
    const { getByText, getByTestId, queryByTestId } = await render(
      <HeightSelectionScreen initialHeightCm={170} />
    );

    await press(getByTestId('height-unit-ft'));
    expect(getByTestId('height-wheel-ft')).toBeTruthy();
    expect(getByTestId('height-wheel-in')).toBeTruthy();
    expect(queryByTestId('height-wheel-cm')).toBeNull();
    expect(getByText('That’s 170 cm')).toBeTruthy();
  });

  it('opens in ft when initialUnit is ft', async () => {
    const { getByTestId } = await render(<HeightSelectionScreen initialUnit="ft" />);
    expect(getByTestId('height-wheel-ft')).toBeTruthy();
  });

  it('continues with the current value and unit', async () => {
    const onContinue = jest.fn();
    const { getByTestId } = await render(
      <HeightSelectionScreen initialHeightCm={170} onContinue={onContinue} />
    );

    await press(getByTestId('height-continue-button'));
    expect(onContinue).toHaveBeenCalledWith(170, 'cm');
  });
});
