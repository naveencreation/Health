import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { TrainFocusScreen } from '../TrainFocusScreen';

jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('react-native-svg', () => ({
  __esModule: true,
  default: ({ children }: any) => children,
  Path: () => null,
}));
jest.mock('../../hooks/useTraining', () => ({
  useTraining: () => ({ settings: { bodyMapSex: 'male' } }),
}));

describe('TrainFocusScreen', () => {
  it('disables Continue until a muscle is chosen, then passes the selection on', async () => {
    const onContinue = jest.fn();
    const screen = await render(
      <TrainFocusScreen onBack={jest.fn()} onContinue={onContinue} onCardio={jest.fn()} />
    );
    expect(screen.getByText('STEP 1 OF 2')).toBeTruthy();
    expect(screen.getByText('CHOOSE YOUR FOCUS')).toBeTruthy();
    expect(screen.getByText('Tap the muscles you want to train, front and back.')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('train-focus-continue'));
    expect(onContinue).not.toHaveBeenCalled();
  });

  it('arrives with the suggested muscles as removable chips and continues with them', async () => {
    const onContinue = jest.fn();
    const screen = await render(
      <TrainFocusScreen
        initialMuscles={['chest', 'triceps']}
        onBack={jest.fn()}
        onContinue={onContinue}
        onCardio={jest.fn()}
      />
    );
    expect(screen.getByTestId('train-focus-chip-chest')).toBeTruthy();
    expect(screen.getByTestId('train-focus-chip-triceps')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('train-focus-chip-triceps'));
    expect(screen.queryByTestId('train-focus-chip-triceps')).toBeNull();

    await fireEvent.press(screen.getByTestId('train-focus-continue'));
    expect(onContinue).toHaveBeenCalledWith(['chest']);
  });

  it('jumps straight to the cardio build from the Or start with tile', async () => {
    const onCardio = jest.fn();
    const screen = await render(
      <TrainFocusScreen onBack={jest.fn()} onContinue={jest.fn()} onCardio={onCardio} />
    );
    await fireEvent.press(screen.getByTestId('train-focus-cardio'));
    expect(onCardio).toHaveBeenCalled();
  });
});
