import React from 'react';
import { Text } from 'react-native';
import { act, render } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

const mockTimings: { to: number; cb?: (finished: boolean) => void }[] = [];

jest.mock('react-native-reanimated', () => {
  const ReactNative = require('react-native');
  return {
    __esModule: true,
    default: { View: ReactNative.View },
    useSharedValue: (value: number) => {
      const ref = (require('react').useRef as any)(null);
      if (!ref.current) {
        const sv: any = { value };
        sv.get = () => sv.value;
        sv.set = (next: number) => {
          sv.value = next;
        };
        ref.current = sv;
      }
      return ref.current;
    },
    useAnimatedStyle: (factory: () => unknown) => factory(),
    useReducedMotion: () => false,
    withTiming: (to: number, _config: unknown, cb?: (finished: boolean) => void) => {
      mockTimings.push({ to, cb });
      return to;
    },
    runOnJS: (fn: any) => fn,
    Easing: {
      out: (fn: any) => fn,
      inOut: (fn: any) => fn,
      in: (fn: any) => fn,
      cubic: (t: number) => t,
      bezier: () => ({ factory: () => (t: number) => t }),
    },
  };
});
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('@/navigation/OverlayContext', () => ({ useBackHandler: jest.fn() }));

import { BottomSheet } from '../BottomSheet';

const METRICS = {
  frame: { x: 0, y: 0, width: 360, height: 800 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

const tree = (visible: boolean) => (
  <SafeAreaProvider initialMetrics={METRICS}>
    <BottomSheet visible={visible} onClose={jest.fn()} title="Sheet" testID="sheet">
      <Text>Body</Text>
    </BottomSheet>
  </SafeAreaProvider>
);

const layout = (height: number) => ({
  nativeEvent: { layout: { x: 0, y: 0, width: 360, height } },
});

describe('BottomSheet motion', () => {
  beforeEach(() => {
    mockTimings.length = 0;
  });

  it('starts the open once, from the first layout, not from the effect', async () => {
    const view = await render(tree(true));
    // Nothing animated yet: the panel waits for its real height
    expect(mockTimings.filter(t => t.to === 1)).toHaveLength(0);
    await act(async () => {
      view.getByTestId('sheet-panel').props.onLayout(layout(300));
    });
    expect(mockTimings.filter(t => t.to === 1)).toHaveLength(1);
    // A later layout (content grew) does not restart it
    await act(async () => {
      view.getByTestId('sheet-panel').props.onLayout(layout(340));
    });
    expect(mockTimings.filter(t => t.to === 1)).toHaveLength(1);
  });

  it('unmounts from the exit animation completing, not from a timer', async () => {
    const view = await render(tree(true));
    await act(async () => {
      view.getByTestId('sheet-panel').props.onLayout(layout(300));
    });
    await view.rerender(tree(false));
    const exit = mockTimings.filter(t => t.to === 0);
    expect(exit).toHaveLength(1);
    expect(view.getByTestId('sheet', { includeHiddenElements: true })).toBeTruthy();
    await act(async () => {
      exit[0].cb?.(true);
    });
    expect(view.queryByTestId('sheet', { includeHiddenElements: true })).toBeNull();
  });

  it('keeps the sheet when the exit is cut short by a re-open', async () => {
    const view = await render(tree(true));
    await act(async () => {
      view.getByTestId('sheet-panel').props.onLayout(layout(300));
    });
    await view.rerender(tree(false));
    await view.rerender(tree(true));
    // The re-open starts straight away: the panel is still laid out
    expect(mockTimings.filter(t => t.to === 1)).toHaveLength(2);
    await act(async () => {
      mockTimings.find(t => t.to === 0)?.cb?.(false);
    });
    expect(view.getByTestId('sheet')).toBeTruthy();
  });
});
