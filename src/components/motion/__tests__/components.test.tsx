import React from 'react';
import { Text, View } from 'react-native';
import { act, fireEvent, render } from '@testing-library/react-native';

jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('@/utils/haptics', () => ({
  haptics: {
    selection: jest.fn(() => Promise.resolve()),
    impactLight: jest.fn(() => Promise.resolve()),
    impactMedium: jest.fn(() => Promise.resolve()),
    impactHeavy: jest.fn(() => Promise.resolve()),
    success: jest.fn(() => Promise.resolve()),
    warning: jest.fn(() => Promise.resolve()),
  },
}));
const mockReduced = jest.fn(() => false);
jest.mock('../useReducedMotionPref', () => ({ useReducedMotionPref: () => mockReduced() }));

import { haptics } from '@/utils/haptics';
import { emulateTimingCallbacks } from '../testing/timingTestUtils';
import {
  Confetti,
  Countdown,
  CountUp,
  HeadlineReveal,
  HoldToConfirm,
  LabelMorph,
  NumberRoll,
  PressableScale,
  ProgressFill,
  ProgressRing,
  RestDrainBar,
  RulerPicker,
  StaggerIn,
  StreakFlame,
  SwipeRow,
  TickRing,
  WheelPicker,
} from '..';

const h = haptics as unknown as Record<string, jest.Mock>;

beforeEach(() => {
  jest.useFakeTimers();
  mockReduced.mockReturnValue(false);
  Object.values(h).forEach(fn => fn.mockClear());
});
afterEach(() => jest.useRealTimers());

describe('PressableScale', () => {
  it('presses, fires the haptic and keeps the label', async () => {
    const onPress = jest.fn();
    const view = await render(
      <PressableScale onPress={onPress} haptic="selection" accessibilityLabel="Go">
        <Text>Go</Text>
      </PressableScale>
    );
    await fireEvent.press(view.getByLabelText('Go'));
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(h.selection).toHaveBeenCalledTimes(1);
  });
  it('renders under reduced motion', async () => {
    mockReduced.mockReturnValue(true);
    const view = await render(
      <PressableScale accessibilityLabel="A">
        <Text>A</Text>
      </PressableScale>
    );
    expect(view.getByLabelText('A')).toBeTruthy();
  });
});

describe('NumberRoll / CountUp', () => {
  it('shows the formatted value and exposes it as a label', async () => {
    const view = await render(<NumberRoll value={12.5} format={n => `${n} kg`} />);
    expect(view.getByText('12.5 kg')).toBeTruthy();
  });
  it('rolls on change, then settles back to plain text', async () => {
    const view = await render(<NumberRoll value={59} />);
    await view.rerender(<NumberRoll value={60} />);
    expect(view.getByLabelText('60')).toBeTruthy();
    await act(async () => {
      jest.advanceTimersByTime(500);
    });
    expect(view.getByText('60')).toBeTruthy();
  });
  it('passes fit props to the resting Text', async () => {
    const view = await render(
      <NumberRoll value="1,200" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} />
    );
    const text = view.getByText('1,200');
    expect(text.props.numberOfLines).toBe(1);
    expect(text.props.adjustsFontSizeToFit).toBe(true);
    expect(text.props.minimumFontScale).toBe(0.6);
  });
  it('swaps instantly under reduced motion', async () => {
    mockReduced.mockReturnValue(true);
    const view = await render(<NumberRoll value={1} />);
    await view.rerender(<NumberRoll value={2} />);
    expect(view.getByText('2')).toBeTruthy();
  });
  it('CountUp ends at the final value', async () => {
    const view = await render(<CountUp to={80} />);
    await act(async () => {
      jest.advanceTimersByTime(1000);
    });
    expect(view.getByText('80')).toBeTruthy();
  });
  it('CountUp shows the final value immediately when reduced', async () => {
    mockReduced.mockReturnValue(true);
    const view = await render(<CountUp to={80} />);
    expect(view.getByText('80')).toBeTruthy();
  });
});

describe('RulerPicker / WheelPicker', () => {
  it('reports a new value and a selection haptic when scrolled to a detent', async () => {
    const onChange = jest.fn();
    const view = await render(
      <RulerPicker
        min={0}
        max={100}
        step={2.5}
        value={50}
        onChange={onChange}
        unit="kg"
        testID="r"
      />
    );
    // detent width is 14, so index 22 -> 55 kg
    await fireEvent.scroll(view.getByTestId('r-scroll'), {
      nativeEvent: { contentOffset: { x: 22 * 14, y: 0 } },
    });
    expect(onChange).toHaveBeenCalledWith(55);
    expect(h.selection).toHaveBeenCalled();
  });
  it('warns at the maximum', async () => {
    const onChange = jest.fn();
    const view = await render(
      <RulerPicker min={0} max={10} step={1} value={5} onChange={onChange} testID="r" />
    );
    await fireEvent.scroll(view.getByTestId('r-scroll'), {
      nativeEvent: { contentOffset: { x: 10 * 14, y: 0 } },
    });
    expect(onChange).toHaveBeenCalledWith(10);
    expect(h.warning).toHaveBeenCalled();
  });
  it('supports accessibility increment', async () => {
    const onChange = jest.fn();
    const view = await render(
      <RulerPicker min={0} max={10} step={1} value={5} onChange={onChange} testID="r" />
    );
    await fireEvent(view.getByTestId('r'), 'accessibilityAction', {
      nativeEvent: { actionName: 'increment' },
    });
    expect(onChange).toHaveBeenCalledWith(6);
  });
  it('WheelPicker scrolls vertically', async () => {
    const onChange = jest.fn();
    const view = await render(
      <WheelPicker min={10} max={90} value={30} onChange={onChange} testID="w" />
    );
    await fireEvent.scroll(view.getByTestId('w-scroll'), {
      nativeEvent: { contentOffset: { x: 0, y: 25 * 44 } },
    });
    expect(onChange).toHaveBeenCalledWith(35);
  });
});

describe('TickRing', () => {
  it('toggles with a medium haptic when checking', async () => {
    const onToggle = jest.fn();
    const view = await render(
      <TickRing checked={false} onToggle={onToggle} accessibilityLabel="Set 1" />
    );
    await fireEvent.press(view.getByLabelText('Set 1'));
    expect(onToggle).toHaveBeenCalledWith(true);
    expect(h.impactMedium).toHaveBeenCalledTimes(1);
  });
  it('is a checkbox and does not buzz when unchecking', async () => {
    const onToggle = jest.fn();
    const view = await render(<TickRing checked onToggle={onToggle} accessibilityLabel="Set 1" />);
    expect(view.getByRole('checkbox', { checked: true })).toBeTruthy();
    await fireEvent.press(view.getByLabelText('Set 1'));
    expect(onToggle).toHaveBeenCalledWith(false);
    expect(h.impactMedium).not.toHaveBeenCalled();
  });
});

describe('RestDrainBar', () => {
  it('renders the progressbar value and fires haptics only when enabled', async () => {
    const view = await render(
      <RestDrainBar remainingMs={5000} totalMs={90000} haptics testID="bar" />
    );
    expect(view.getByTestId('bar').props.accessibilityValue.now).toBe(5);
    await view.rerender(<RestDrainBar remainingMs={3000} totalMs={90000} haptics testID="bar" />);
    expect(h.impactLight).toHaveBeenCalledTimes(1);
    await view.rerender(<RestDrainBar remainingMs={0} totalMs={90000} haptics testID="bar" />);
    expect(h.impactHeavy).toHaveBeenCalledTimes(1);
  });
  it('drains once to empty over the whole remaining time, not per tick', async () => {
    const spy = jest.spyOn(require('react-native-reanimated'), 'withTiming');
    try {
      const view = await render(<RestDrainBar remainingMs={60000} totalMs={60000} />);
      expect(spy).toHaveBeenLastCalledWith(0, expect.objectContaining({ duration: 60000 }));
      const calls = spy.mock.calls.length;
      // Normal parent ticks leave the running drain alone
      await act(async () => {
        jest.advanceTimersByTime(1000);
      });
      await view.rerender(<RestDrainBar remainingMs={59000} totalMs={60000} />);
      await act(async () => {
        jest.advanceTimersByTime(1000);
      });
      await view.rerender(<RestDrainBar remainingMs={58000} totalMs={60000} />);
      expect(spy.mock.calls.length).toBe(calls);
    } finally {
      spy.mockRestore();
    }
  });
  it('retargets when the rest is resized, then drains the new remainder', async () => {
    const spy = jest.spyOn(require('react-native-reanimated'), 'withTiming');
    try {
      const view = await render(<RestDrainBar remainingMs={40000} totalMs={60000} />);
      spy.mockClear();
      await view.rerender(<RestDrainBar remainingMs={55000} totalMs={60000} />);
      expect(spy).toHaveBeenCalledWith(55000 / 60000, expect.objectContaining({ duration: 180 }));
      expect(spy).toHaveBeenCalledWith(0, expect.objectContaining({ duration: 55000 - 180 }));
    } finally {
      spy.mockRestore();
    }
  });
  it('is silent by default', async () => {
    const view = await render(<RestDrainBar remainingMs={4000} totalMs={60000} />);
    await view.rerender(<RestDrainBar remainingMs={3000} totalMs={60000} />);
    expect(h.impactLight).not.toHaveBeenCalled();
  });
});

describe('ProgressRing / ProgressFill', () => {
  it('fires success once when crossing 100%, not on mount', async () => {
    const view = await render(<ProgressRing progress={1} testID="ring" />);
    expect(h.success).not.toHaveBeenCalled();
    await view.rerender(<ProgressRing progress={0.5} testID="ring" />);
    await view.rerender(<ProgressRing progress={1} testID="ring" />);
    expect(h.success).toHaveBeenCalledTimes(1);
    expect(view.getByTestId('ring').props.accessibilityValue.now).toBe(100);
  });
  it('does not pulse or fire success when pulse is false', async () => {
    const view = await render(<ProgressRing progress={0.5} pulse={false} testID="ring" />);
    await view.rerender(<ProgressRing progress={1} pulse={false} testID="ring" />);
    expect(h.success).not.toHaveBeenCalled();
  });
  it('never pulses when resetKey changes to an already complete value', async () => {
    const view = await render(<ProgressRing progress={0.4} resetKey="a" testID="ring" />);
    await view.rerender(<ProgressRing progress={1} resetKey="b" testID="ring" />);
    expect(h.success).not.toHaveBeenCalled();
    await view.rerender(<ProgressRing progress={0.3} resetKey="b" testID="ring" />);
    await view.rerender(<ProgressRing progress={1} resetKey="b" testID="ring" />);
    expect(h.success).toHaveBeenCalledTimes(1);
  });
  it('ProgressFill honours pulse and resetKey', async () => {
    const view = await render(<ProgressFill progress={0.2} resetKey={1} testID="fill" />);
    await view.rerender(<ProgressFill progress={1} resetKey={2} testID="fill" />);
    expect(h.success).not.toHaveBeenCalled();
  });
  it('ProgressFill behaves the same', async () => {
    const view = await render(<ProgressFill progress={0.2} testID="fill" />);
    await view.rerender(<ProgressFill progress={1} testID="fill" />);
    expect(h.success).toHaveBeenCalledTimes(1);
  });
});

describe('HoldToConfirm', () => {
  // Confirmation comes from the fill animation finishing; emulate that callback under fake timers
  let restoreTiming: () => void;
  beforeEach(() => {
    restoreTiming = emulateTimingCallbacks();
  });
  afterEach(() => restoreTiming());

  it('confirms when the fill completes', async () => {
    const onConfirm = jest.fn();
    const view = await render(<HoldToConfirm label="Delete" onConfirm={onConfirm} />);
    const btn = view.getByRole('button');
    await fireEvent(btn, 'pressIn');
    await act(async () => {
      jest.advanceTimersByTime(649);
    });
    expect(onConfirm).not.toHaveBeenCalled();
    await act(async () => {
      jest.advanceTimersByTime(2);
    });
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(h.impactHeavy).toHaveBeenCalledTimes(1);
  });
  it('does not confirm on early release', async () => {
    const onConfirm = jest.fn();
    const view = await render(<HoldToConfirm label="Delete" onConfirm={onConfirm} />);
    const btn = view.getByRole('button');
    await fireEvent(btn, 'pressIn');
    await act(async () => {
      jest.advanceTimersByTime(300);
    });
    await fireEvent(btn, 'pressOut');
    await act(async () => {
      jest.advanceTimersByTime(1000);
    });
    expect(onConfirm).not.toHaveBeenCalled();
  });
  it('is accessible: role, hint and an activate action that confirms directly', async () => {
    const onConfirm = jest.fn();
    const view = await render(<HoldToConfirm label="Delete" onConfirm={onConfirm} />);
    const btn = view.getByRole('button');
    expect(btn.props.accessibilityHint).toBeTruthy();
    expect(btn.props.accessibilityActions).toEqual([{ name: 'activate', label: 'Delete' }]);
    await fireEvent(btn, 'accessibilityAction', { nativeEvent: { actionName: 'activate' } });
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
});

describe('SwipeRow', () => {
  it('commits through the accessibility action after slide-out and collapse', async () => {
    const onCommit = jest.fn();
    const view = await render(
      <SwipeRow
        onCommit={onCommit}
        actionLabel="Delete set"
        accessibilityLabel="Set 1"
        testID="row"
      >
        <Text>Row</Text>
      </SwipeRow>
    );
    const row = view.getByTestId('row');
    expect(row.props.accessibilityActions).toEqual([{ name: 'activate', label: 'Delete set' }]);
    await fireEvent(row, 'accessibilityAction', { nativeEvent: { actionName: 'activate' } });
    expect(h.impactHeavy).toHaveBeenCalledTimes(1);
    expect(onCommit).not.toHaveBeenCalled();
    await act(async () => {
      jest.advanceTimersByTime(381);
    });
    expect(onCommit).toHaveBeenCalledTimes(1);
  });
  it('only commits once and respects enabled=false', async () => {
    const onCommit = jest.fn();
    const view = await render(
      <SwipeRow onCommit={onCommit} enabled={false} testID="row">
        <Text>Row</Text>
      </SwipeRow>
    );
    await fireEvent(view.getByTestId('row'), 'accessibilityAction', {
      nativeEvent: { actionName: 'activate' },
    });
    await act(async () => {
      jest.advanceTimersByTime(1000);
    });
    expect(onCommit).not.toHaveBeenCalled();
  });
  it('still commits the delete when unmounted mid-animation', async () => {
    const onCommit = jest.fn();
    const view = await render(
      <SwipeRow onCommit={onCommit} testID="row">
        <Text>Row</Text>
      </SwipeRow>
    );
    await fireEvent(view.getByTestId('row'), 'accessibilityAction', {
      nativeEvent: { actionName: 'activate' },
    });
    await act(async () => {
      jest.advanceTimersByTime(100);
    });
    expect(onCommit).not.toHaveBeenCalled();
    await view.unmount();
    expect(onCommit).toHaveBeenCalledTimes(1);
    await act(async () => {
      jest.advanceTimersByTime(1000);
    });
    expect(onCommit).toHaveBeenCalledTimes(1);
  });
  it('restores itself when onCommit reports nothing was removed', async () => {
    const onCommit = jest.fn(() => false as const);
    const view = await render(
      <SwipeRow onCommit={onCommit} testID="row">
        <Text>Row</Text>
      </SwipeRow>
    );
    const activate = () =>
      fireEvent(view.getByTestId('row'), 'accessibilityAction', {
        nativeEvent: { actionName: 'activate' },
      });
    await activate();
    await act(async () => {
      jest.advanceTimersByTime(381);
    });
    expect(onCommit).toHaveBeenCalledTimes(1);
    // The row is usable again: a second activation commits a second time
    await activate();
    await act(async () => {
      jest.advanceTimersByTime(381);
    });
    expect(onCommit).toHaveBeenCalledTimes(2);
  });
  it('restores a row that is still mounted shortly after commit', async () => {
    const onCommit = jest.fn();
    const view = await render(
      <SwipeRow onCommit={onCommit} testID="row">
        <Text>Row</Text>
      </SwipeRow>
    );
    const activate = () =>
      fireEvent(view.getByTestId('row'), 'accessibilityAction', {
        nativeEvent: { actionName: 'activate' },
      });
    await activate();
    await act(async () => {
      jest.advanceTimersByTime(381 + 100);
    });
    await activate();
    await act(async () => {
      jest.advanceTimersByTime(381);
    });
    expect(onCommit).toHaveBeenCalledTimes(2);
  });
  it('commits with a fade under reduced motion', async () => {
    mockReduced.mockReturnValue(true);
    const onCommit = jest.fn();
    const view = await render(
      <SwipeRow onCommit={onCommit} testID="row">
        <Text>Row</Text>
      </SwipeRow>
    );
    await fireEvent(view.getByTestId('row'), 'accessibilityAction', {
      nativeEvent: { actionName: 'activate' },
    });
    await act(async () => {
      jest.advanceTimersByTime(200);
    });
    expect(onCommit).toHaveBeenCalledTimes(1);
  });
});

describe('Confetti', () => {
  it('renders an overlay with particles when triggered, then clears', async () => {
    const onDone = jest.fn();
    const view = await render(<Confetti trigger={1} onDone={onDone} />);
    expect(view.getByTestId('confetti-overlay')).toBeTruthy();
    await act(async () => {
      jest.advanceTimersByTime(950);
    });
    expect(view.queryByTestId('confetti-overlay')).toBeNull();
    expect(onDone).toHaveBeenCalled();
  });
  it('renders nothing when idle or reduced', async () => {
    const idle = await render(<Confetti trigger={0} />);
    expect(idle.queryByTestId('confetti-overlay')).toBeNull();
    mockReduced.mockReturnValue(true);
    const reduced = await render(<Confetti trigger={1} />);
    expect(reduced.queryByTestId('confetti-overlay')).toBeNull();
  });
});

describe('small helpers', () => {
  it('StaggerIn renders every child', async () => {
    const view = await render(
      <StaggerIn>
        {Array.from({ length: 8 }, (_, i) => (
          <View key={i}>
            <Text>{`item ${i}`}</Text>
          </View>
        ))}
      </StaggerIn>
    );
    expect(view.getByText('item 0')).toBeTruthy();
    expect(view.getByText('item 7')).toBeTruthy();
  });
  it('HeadlineReveal lines are headings for screen readers', async () => {
    const view = await render(<HeadlineReveal lines={['Workout', 'complete']} />);
    expect(view.getByText('Workout').props.accessibilityRole).toBe('header');
    expect(view.getByText('complete').props.accessibilityRole).toBe('header');
  });
  it('HeadlineReveal renders each line', async () => {
    const view = await render(<HeadlineReveal lines={['Workout', 'complete']} />);
    expect(view.getByText('Workout')).toBeTruthy();
    expect(view.getByText('complete')).toBeTruthy();
  });
  it('LabelMorph shows the new label straight away and keeps a single visible layer', async () => {
    const view = await render(<LabelMorph label="Start 3" />);
    expect(view.getAllByText('Start 3').length).toBeGreaterThan(0);
    await view.rerender(<LabelMorph label="Start 4" />);
    // The old layer leaves through its `exiting` animation, which Reanimated owns
    expect(view.queryAllByText('Start 3')).toHaveLength(0);
    expect(view.getAllByText('Start 4').length).toBeGreaterThan(0);
  });
  it('Countdown counts down to Go with haptics', async () => {
    const onDone = jest.fn();
    const view = await render(<Countdown from={2} active onDone={onDone} />);
    expect(view.getByText('2')).toBeTruthy();
    await act(async () => {
      jest.advanceTimersByTime(1000);
    });
    expect(view.getByText('1')).toBeTruthy();
    await act(async () => {
      jest.advanceTimersByTime(1000);
    });
    expect(view.getByText('Go')).toBeTruthy();
    expect(h.impactMedium).toHaveBeenCalledTimes(1);
    expect(h.impactLight).toHaveBeenCalledTimes(2);
    await act(async () => {
      jest.advanceTimersByTime(1000);
    });
    expect(onDone).toHaveBeenCalledTimes(1);
  });
  it('StreakFlame buzzes only when the streak goes up', async () => {
    const view = await render(<StreakFlame streak={3} />);
    expect(h.success).not.toHaveBeenCalled();
    await view.rerender(<StreakFlame streak={4} />);
    expect(h.success).toHaveBeenCalledTimes(1);
    await view.rerender(<StreakFlame streak={2} />);
    expect(h.success).toHaveBeenCalledTimes(1);
  });
});
