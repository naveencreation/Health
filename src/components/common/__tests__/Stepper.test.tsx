import React from 'react';
import { act, fireEvent, render } from '@testing-library/react-native';
import { Stepper } from '../Stepper';

jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('@/utils/haptics', () => ({
  haptics: {
    selection: jest.fn(() => Promise.resolve()),
    impactLight: jest.fn(() => Promise.resolve()),
    warning: jest.fn(() => Promise.resolve()),
  },
}));
import { haptics } from '@/utils/haptics';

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

  it('renders the formatted value (backward compatible text)', async () => {
    const view = await render(
      <Stepper value={90} format={v => `${v} s`} onChange={jest.fn()} accessibilityLabel="Rest" />
    );
    expect(view.getByText('90 s')).toBeTruthy();
  });

  it('steps once on tap with a light haptic', async () => {
    const onChange = jest.fn();
    const view = await render(
      <Stepper value={5} step={2.5} onChange={onChange} accessibilityLabel="Weight" />
    );
    await fireEvent.press(view.getByLabelText('Increase Weight'));
    expect(onChange).toHaveBeenCalledWith(7.5);
    expect(haptics.impactLight).toHaveBeenCalled();
  });

  it('warns instead of changing at a limit', async () => {
    const onChange = jest.fn();
    const view = await render(
      <Stepper value={10} max={10} onChange={onChange} accessibilityLabel="Reps" />
    );
    await fireEvent.press(view.getByLabelText('Increase Reps'));
    expect(onChange).not.toHaveBeenCalled();
    expect(haptics.warning).toHaveBeenCalled();
  });

  it('accelerates while held and stops at the limit', async () => {
    const onChange = jest.fn();
    let current = 5;
    const view = await render(
      <Stepper value={current} max={8} onChange={onChange} accessibilityLabel="Reps" />
    );
    await fireEvent(view.getByLabelText('Increase Reps'), 'longPress');
    await act(async () => {
      jest.advanceTimersByTime(2000);
    });
    // 5 -> 6 -> 7 -> 8 reaches the max, then the repeat stops
    expect(onChange.mock.calls.map(c => c[0])).toEqual([6, 7, 8]);
  });

  it('uses next/prev ladders instead of the fixed step', async () => {
    const ladder = [30, 45, 60, 90, 120];
    const onChange = jest.fn();
    const next = (v: number) => ladder[Math.min(ladder.length - 1, ladder.indexOf(v) + 1)];
    const prev = (v: number) => ladder[Math.max(0, ladder.indexOf(v) - 1)];
    const view = await render(
      <Stepper
        value={60}
        next={next}
        prev={prev}
        min={30}
        max={120}
        onChange={onChange}
        accessibilityLabel="Rest"
      />
    );
    await fireEvent.press(view.getByLabelText('Increase Rest'));
    expect(onChange).toHaveBeenLastCalledWith(90);
    await view.rerender(
      <Stepper
        value={60}
        next={next}
        prev={prev}
        min={30}
        max={120}
        onChange={onChange}
        accessibilityLabel="Rest"
      />
    );
    await fireEvent.press(view.getByLabelText('Decrease Rest'));
    expect(onChange).toHaveBeenLastCalledWith(45);
  });

  it('warns when a ladder result equals the value or leaves min/max', async () => {
    const onChange = jest.fn();
    (haptics.warning as jest.Mock).mockClear();
    const view = await render(
      <Stepper
        value={120}
        next={() => 150}
        prev={v => v}
        min={30}
        max={120}
        onChange={onChange}
        accessibilityLabel="Rest"
      />
    );
    await fireEvent.press(view.getByLabelText('Increase Rest'));
    await fireEvent.press(view.getByLabelText('Decrease Rest'));
    expect(onChange).not.toHaveBeenCalled();
    expect(haptics.warning).toHaveBeenCalledTimes(2);
  });
});
