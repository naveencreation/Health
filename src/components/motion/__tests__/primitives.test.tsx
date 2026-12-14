import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { act, fireEvent, render } from '@testing-library/react-native';

jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('@/utils/haptics', () => ({
  haptics: {
    selection: jest.fn(() => Promise.resolve()),
    warning: jest.fn(() => Promise.resolve()),
  },
}));
const mockReduced = jest.fn(() => false);
jest.mock('../useReducedMotionPref', () => ({ useReducedMotionPref: () => mockReduced() }));

import { haptics } from '@/utils/haptics';
import { CrossFade, SegmentThumb, useShake } from '..';

const h = haptics as unknown as Record<string, jest.Mock>;

beforeEach(() => {
  mockReduced.mockReturnValue(false);
  Object.values(h).forEach(fn => fn.mockClear());
});

describe('useShake', () => {
  const Probe = ({ onReady }: { onReady: (shake: () => void) => void }) => {
    const { shake } = useShake();
    onReady(shake);
    return null;
  };

  it('fires the warning haptic', async () => {
    let shake = () => {};
    await render(<Probe onReady={s => (shake = s)} />);
    await act(async () => shake());
    expect(h.warning).toHaveBeenCalledTimes(1);
  });

  it('still fires the haptic under reduced motion', async () => {
    mockReduced.mockReturnValue(true);
    let shake = () => {};
    await render(<Probe onReady={s => (shake = s)} />);
    await act(async () => shake());
    expect(h.warning).toHaveBeenCalledTimes(1);
  });
});

describe('CrossFade', () => {
  it('renders children and keeps them mounted across key changes', async () => {
    const view = await render(
      <CrossFade transitionKey="a">
        <Text>body</Text>
      </CrossFade>
    );
    expect(view.getByText('body')).toBeTruthy();
    await view.rerender(
      <CrossFade transitionKey="b">
        <Text>body</Text>
      </CrossFade>
    );
    expect(view.getByText('body')).toBeTruthy();
  });
});

describe('SegmentThumb', () => {
  const flat = (style: unknown) => StyleSheet.flatten(style as never) as Record<string, unknown>;

  it('renders nothing until measured, then a thumb one segment wide', async () => {
    const view = await render(
      <SegmentThumb testID="thumb" index={1} count={2} gap={2} style={{ opacity: 1 }} />
    );
    const wrapper = view.getByTestId('thumb');
    expect(wrapper.children).toHaveLength(0);
    await fireEvent(wrapper, 'layout', {
      nativeEvent: { layout: { x: 0, y: 0, width: 206, height: 44 } },
    });
    // The Reanimated mock evaluates the animated style at render time: render once more so the
    // shared value written by the layout effect is read.
    await view.rerender(
      <SegmentThumb testID="thumb" index={1} count={2} gap={2} style={{ opacity: 1 }} />
    );
    const thumb = view.getByTestId('thumb').children[0] as unknown as {
      props: { style: unknown };
    };
    const style = flat(thumb.props.style);
    // (206 - 2 * 3 - 2) / 2 = 99
    expect(style.width).toBe(99);
    expect(style.elevation).toBe(0);
    // first layout is placed at the active segment without animating: 3 + 1 * (99 + 2)
    expect(style.transform).toEqual([{ translateX: 104 }]);
  });
});
