import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { TrainFocusScreen } from '../TrainFocusScreen';

jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual('react-native-safe-area-context'),
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('react-native-svg', () => ({
  __esModule: true,
  default: ({ children }: any) => children,
  Path: () => null,
}));
jest.mock('../../components/BodyMap', () => {
  const { View } = require('react-native');
  return {
    BodyMap: ({ testID, selectedMuscles }: any) => (
      <View testID={testID} selectedMuscles={selectedMuscles} />
    ),
  };
});
jest.mock('../../hooks/useTraining', () => ({
  useTraining: () => ({ settings: { bodyMapSex: 'male' } }),
}));

describe('TrainFocusScreen', () => {
  it('disables Continue until a muscle is chosen, then passes the selection on', async () => {
    const onContinue = jest.fn();
    const screen = await render(
      <TrainFocusScreen onBack={jest.fn()} onContinue={onContinue} onCardio={jest.fn()} />
    );
    expect(screen.getByText('Step 1 of 2')).toBeTruthy();
    expect(screen.getByText('What do you want to train?')).toBeTruthy();
    expect(screen.getByText('Choose an area to continue')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('train-focus-continue'));
    expect(onContinue).not.toHaveBeenCalled();
  });

  it('arrives with the suggested muscles selected and continues with them', async () => {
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
    expect(screen.getByText('1 muscle selected')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('train-focus-continue'));
    expect(onContinue).toHaveBeenCalledWith(['chest']);
  });

  it('tapping a chip selects the muscle and feeds the body map', async () => {
    const screen = await render(
      <TrainFocusScreen onBack={jest.fn()} onContinue={jest.fn()} onCardio={jest.fn()} />
    );
    expect(screen.getByText('Tap a group or muscle below')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('train-focus-chip-biceps'));
    expect(screen.getByText('1 muscle selected')).toBeTruthy();
    expect(screen.getByTestId('train-focus-map-front').props.selectedMuscles).toEqual(['biceps']);
    expect(screen.queryByText('Choose an area to continue')).toBeNull();
  });

  it('Select all fills a group and then shows Clear', async () => {
    const onContinue = jest.fn();
    const screen = await render(
      <TrainFocusScreen onBack={jest.fn()} onContinue={onContinue} onCardio={jest.fn()} />
    );
    await fireEvent.press(screen.getByTestId('train-focus-group-toggle-core'));
    expect(screen.getByText('2 muscles selected')).toBeTruthy();
    expect(screen.getByLabelText('Clear Core')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('train-focus-continue'));
    expect(onContinue).toHaveBeenCalledWith(['abs', 'obliques']);
    await fireEvent.press(screen.getByTestId('train-focus-group-toggle-core'));
    expect(screen.getByText('Tap a group or muscle below')).toBeTruthy();
  });

  it('Full body selects every muscle and clears on a second tap', async () => {
    const screen = await render(
      <TrainFocusScreen onBack={jest.fn()} onContinue={jest.fn()} onCardio={jest.fn()} />
    );
    await fireEvent.press(screen.getByTestId('train-focus-full-body'));
    expect(screen.getByText('15 muscles selected')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('train-focus-full-body'));
    expect(screen.getByText('Tap a group or muscle below')).toBeTruthy();
  });

  it('skips to the full list with no muscles', async () => {
    const onContinue = jest.fn();
    const screen = await render(
      <TrainFocusScreen onBack={jest.fn()} onContinue={onContinue} onCardio={jest.fn()} />
    );
    await fireEvent.press(screen.getByTestId('train-focus-skip'));
    expect(onContinue).toHaveBeenCalledWith([]);
  });

  it('jumps straight to the cardio build from the Cardio row', async () => {
    const onCardio = jest.fn();
    const screen = await render(
      <TrainFocusScreen onBack={jest.fn()} onContinue={jest.fn()} onCardio={onCardio} />
    );
    await fireEvent.press(screen.getByTestId('train-focus-cardio'));
    expect(onCardio).toHaveBeenCalled();
  });
});
