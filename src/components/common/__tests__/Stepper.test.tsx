import React from 'react';
import { act, fireEvent, render } from '@testing-library/react-native';
import { Stepper } from '../Stepper';

jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('@/utils/haptics', () => ({ haptics: { selection: jest.fn(() => Promise.resolve()) } }));

describe('Stepper', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('exposes labelled 48 px buttons', async () => {
    const view = await render(<Stepper value={5} onChange={jest.fn()} accessibilityLabel="Reps" />);
    const inc = view.getByLabelText('Increase Reps');
    expect(view.getByLabelText('Decrease Reps')).toBeTruthy();
    const style = Array.isArray(inc.props.style)
      ? Object.assign({}, ...inc.props.style.flat())
      : inc.props.style;
    expect(style.width).toBe(48);
    expect(style.height).toBe(48);
  });

  it('clears the auto-repeat interval on unmount', async () => {
    const onChange = jest.fn();
    const view = await render(<Stepper value={5} onChange={onChange} accessibilityLabel="Reps" />);
    await fireEvent(view.getByLabelText('Increase Reps'), 'longPress');
    await act(async () => {
      jest.advanceTimersByTime(300);
    });
    const callsWhileMounted = onChange.mock.calls.length;
    expect(callsWhileMounted).toBeGreaterThan(0);
    await view.unmount();
    await act(async () => {
      jest.advanceTimersByTime(1000);
    });
    expect(onChange.mock.calls.length).toBe(callsWhileMounted);
  });
});
