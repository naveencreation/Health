import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import * as Reanimated from 'react-native-reanimated';
import { TrainingBarChart } from '../TrainingBarChart';
import { TrainingLineChart } from '../TrainingLineChart';

jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('react-native-svg', () => {
  const { View } = require('react-native');
  const make = () => {
    const Mock = (props: any) => <View {...props} />;
    return Mock;
  };
  return {
    __esModule: true,
    default: make(),
    Rect: make(),
    Line: make(),
    Circle: make(),
    Polyline: make(),
    G: make(),
  };
});

let mockReduced = false;
jest.mock('@/components/motion/useReducedMotionPref', () => ({
  useReducedMotionPref: () => mockReduced,
}));

const bars = [
  { key: 'a', label: 'A', value: 10 },
  { key: 'b', label: 'B', value: 20 },
  { key: 'c', label: 'C', value: 0 },
];
const points = [
  { key: 'a', label: '1 Dec', value: 60 },
  { key: 'b', label: '2 Dec', value: 62 },
];

const layout = (width: number) => ({
  nativeEvent: { layout: { x: 0, y: 0, width, height: 140 } },
});

describe('training chart draw-on (M21)', () => {
  let spy: jest.SpyInstance;
  beforeEach(() => {
    mockReduced = false;
    spy = jest.spyOn(Reanimated, 'withTiming');
  });
  afterEach(() => spy.mockRestore());

  it('bars grow with a 400 ms timing, staggered, on first view', async () => {
    const { getByLabelText } = await render(
      <TrainingBarChart data={bars} formatValue={String} accessibilityLabel="bars" />
    );
    // Nothing draws (and nothing animates) until the real width is known
    expect(spy).not.toHaveBeenCalled();
    await fireEvent(getByLabelText('bars'), 'layout', layout(320));
    expect(spy).toHaveBeenCalledTimes(3);
    expect(spy.mock.calls[0][1]).toMatchObject({ duration: 400 });
  });

  it('bars are instant under reduced motion', async () => {
    mockReduced = true;
    const { getByLabelText } = await render(
      <TrainingBarChart data={bars} formatValue={String} accessibilityLabel="bars" />
    );
    expect(getByLabelText('bars')).toBeTruthy();
    expect(spy).not.toHaveBeenCalled();
  });

  it('line draws over 500 ms, and is instant under reduced motion', async () => {
    const props = {
      points,
      selectedIndex: 0,
      onSelect: jest.fn(),
      formatValue: String,
      accessibilityLabel: 'line',
    };
    const first = await render(<TrainingLineChart {...props} />);
    expect(spy).not.toHaveBeenCalled();
    await fireEvent(first.getByLabelText('line'), 'layout', layout(320));
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy.mock.calls[0][1]).toMatchObject({ duration: 500 });

    spy.mockClear();
    mockReduced = true;
    const second = await render(<TrainingLineChart {...props} />);
    await fireEvent(
      second.getAllByLabelText('line')[1] ?? second.getByLabelText('line'),
      'layout',
      layout(320)
    );
    expect(spy).not.toHaveBeenCalled();
  });
});
