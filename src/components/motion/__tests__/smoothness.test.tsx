import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { act, render, renderHook } from '@testing-library/react-native';

jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('@/utils/haptics', () => ({
  haptics: {
    selection: jest.fn(() => Promise.resolve()),
    warning: jest.fn(() => Promise.resolve()),
  },
}));
const mockReduced = jest.fn(() => false);
jest.mock('../useReducedMotionPref', () => ({ useReducedMotionPref: () => mockReduced() }));

import { CrossFade, NumberRoll, StaggerIn, useFrozenWhileClosing, usePresence } from '..';
import { splitFormat } from '../CountUp';
import { emulateTimingCallbacks } from '../testing/timingTestUtils';
import { useUndoToast } from '@/hooks/useUndoToast';

beforeEach(() => mockReduced.mockReturnValue(false));

/** The resting Text of a NumberRoll is hidden (opacity 0) exactly while the digit columns roll. */
const isRolling = (
  view: ReturnType<typeof render> extends Promise<infer V> ? V : never,
  t: string
) => (StyleSheet.flatten(view.getByText(t).props.style) as { opacity?: number }).opacity === 0;

describe('NumberRoll smoothness', () => {
  it('starts rolling in the same render the value changes (no frame of the end state)', async () => {
    const view = await render(<NumberRoll value={59} />);
    expect(isRolling(view, '59')).toBe(false);
    await view.rerender(<NumberRoll value={60} />);
    expect(isRolling(view, '60')).toBe(true);
  });

  it('swaps without rolling when a value arrives mid-roll', async () => {
    const view = await render(<NumberRoll value={1} />);
    await view.rerender(<NumberRoll value={2} />);
    expect(isRolling(view, '2')).toBe(true);
    await view.rerender(<NumberRoll value={3} />);
    expect(view.getByText('3')).toBeTruthy();
    expect(isRolling(view, '3')).toBe(false);
  });

  it('rolls again once the timing callback reports the roll finished', async () => {
    jest.useFakeTimers();
    const restore = emulateTimingCallbacks();
    try {
      const view = await render(<NumberRoll value={1} />);
      await view.rerender(<NumberRoll value={2} />);
      expect(isRolling(view, '2')).toBe(true);
      await act(async () => {
        jest.advanceTimersByTime(400);
      });
      expect(isRolling(view, '2')).toBe(false);
      await view.rerender(<NumberRoll value={3} />);
      expect(isRolling(view, '3')).toBe(true);
    } finally {
      restore();
      jest.useRealTimers();
    }
  });

  it('does not roll while animate is false, then rolls once from where it was', async () => {
    const view = await render(<NumberRoll value={10} animate={false} />);
    await view.rerender(<NumberRoll value={11} animate={false} />);
    await view.rerender(<NumberRoll value={12} animate={false} />);
    expect(isRolling(view, '12')).toBe(false);
    await view.rerender(<NumberRoll value={12} animate />);
    expect(isRolling(view, '12')).toBe(true);
  });

  it('keeps the resting text in the tree with the same label while rolling', async () => {
    const view = await render(<NumberRoll value={59} testID="n" />);
    await view.rerender(<NumberRoll value={60} testID="n" />);
    expect(view.getByTestId('n').props.children).toBe('60');
    expect(view.getByLabelText('60')).toBeTruthy();
  });
});

describe('CountUp formatter splitting', () => {
  it('splits a prefix/suffix formatter and rejects anything the UI thread cannot rebuild', () => {
    expect(splitFormat()).toEqual({ prefix: '', suffix: '' });
    expect(splitFormat(n => `~${n}`)).toEqual({ prefix: '~', suffix: '' });
    expect(splitFormat(n => `${n} wk`)).toEqual({ prefix: '', suffix: ' wk' });
    expect(splitFormat(n => n.toLocaleString('en-US'))).toBeNull();
    expect(splitFormat(n => (n > 100 ? 'many' : String(n)))).toBeNull();
  });
});

describe('CrossFade', () => {
  it('fades only on a key change, never on mount', async () => {
    const spy = jest.spyOn(require('react-native-reanimated'), 'withTiming');
    try {
      const view = await render(
        <CrossFade transitionKey="a">
          <Text>body</Text>
        </CrossFade>
      );
      expect(spy).not.toHaveBeenCalled();
      await view.rerender(
        <CrossFade transitionKey="b">
          <Text>body</Text>
        </CrossFade>
      );
      expect(spy).toHaveBeenCalledWith(1, expect.objectContaining({ duration: 140 }));
    } finally {
      spy.mockRestore();
    }
  });
});

describe('StaggerIn', () => {
  it('never remounts a row when items are prepended', async () => {
    let mounts = 0;
    const Row = ({ label }: { label: string }) => {
      React.useEffect(() => {
        mounts += 1;
      }, []);
      return <Text>{label}</Text>;
    };
    const view = await render(
      <StaggerIn>
        <Row key="b" label="b" />
        <Row key="c" label="c" />
      </StaggerIn>
    );
    expect(mounts).toBe(2);
    await view.rerender(
      <StaggerIn>
        <Row key="a" label="a" />
        <Row key="b" label="b" />
        <Row key="c" label="c" />
      </StaggerIn>
    );
    // only the new row mounted; b and c kept their instances
    expect(mounts).toBe(3);
  });
});

describe('presence', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('usePresence stays mounted for the exit duration', async () => {
    const { result, rerender } = await renderHook(
      ({ visible }: { visible: boolean }) => usePresence(visible, 180),
      { initialProps: { visible: true } }
    );
    expect(result.current).toEqual({ mounted: true, isClosing: false });
    await rerender({ visible: false });
    expect(result.current).toEqual({ mounted: true, isClosing: true });
    await act(async () => {
      jest.advanceTimersByTime(181);
    });
    expect(result.current).toEqual({ mounted: false, isClosing: false });
  });

  it('useFrozenWhileClosing keeps the last payload while closing', async () => {
    const { result, rerender } = await renderHook(
      ({ payload }: { payload: string | null }) => useFrozenWhileClosing(payload, 180),
      { initialProps: { payload: null as string | null } }
    );
    expect(result.current.value).toBeNull();
    await rerender({ payload: 'Deleted set' });
    expect(result.current).toEqual({ value: 'Deleted set', isClosing: false });
    await rerender({ payload: null });
    expect(result.current).toEqual({ value: 'Deleted set', isClosing: true });
    await act(async () => {
      jest.advanceTimersByTime(181);
    });
    expect(result.current).toEqual({ value: null, isClosing: false });
  });

  it('useUndoToast keeps lastToast for the exit but reports visible=false at once', async () => {
    const { result } = await renderHook(() => useUndoToast<string>());
    await act(async () => result.current.show('Removed'));
    expect(result.current.visible).toBe(true);
    expect(result.current.toast).toBe('Removed');
    await act(async () => result.current.dismiss());
    expect(result.current.visible).toBe(false);
    expect(result.current.toast).toBeNull();
    expect(result.current.lastToast).toBe('Removed');
    await act(async () => {
      jest.advanceTimersByTime(181);
    });
    expect(result.current.lastToast).toBeNull();
  });
});
