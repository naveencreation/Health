import React from 'react';
import { act, render, waitFor } from '@testing-library/react-native';
import { AccessibilityInfo, Text } from 'react-native';

const mockCloseCallbacks: ((finished: boolean) => void)[] = [];

jest.mock('react-native-reanimated', () => {
  const ReactNative = require('react-native');
  return {
    __esModule: true,
    default: {
      View: ReactNative.View,
    },
    useSharedValue: (value: number) => ({ value }),
    useAnimatedStyle: (factory: () => unknown) => factory(),
    withTiming: (value: number, _config: unknown, cb?: (finished: boolean) => void) => {
      if (cb) mockCloseCallbacks.push(cb);
      return value;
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

import { SlideInSubScreen } from '../SlideInSubScreen';

describe('SlideInSubScreen component', () => {
  it('renders children correctly without throwing worklet or easing errors', async () => {
    const onClosed = jest.fn();
    const { getByText } = await render(
      <SlideInSubScreen isClosing={false} onClosed={onClosed} screenWidth={390}>
        <Text>SubScreen Content</Text>
      </SlideInSubScreen>
    );

    expect(getByText('SubScreen Content')).toBeTruthy();
  });

  it('still calls onClosed when the close animation is interrupted', async () => {
    mockCloseCallbacks.length = 0;
    const onClosed = jest.fn();
    await render(
      <SlideInSubScreen isClosing onClosed={onClosed} screenWidth={390}>
        <Text>x</Text>
      </SlideInSubScreen>
    );
    await waitFor(() => expect(mockCloseCallbacks).toHaveLength(1));
    mockCloseCallbacks[0](false);
    expect(onClosed).toHaveBeenCalledTimes(1);
  });

  it('does not call onClosed when the screen was re-opened mid-close', async () => {
    mockCloseCallbacks.length = 0;
    const onClosed = jest.fn();
    const { rerender } = await render(
      <SlideInSubScreen isClosing onClosed={onClosed} screenWidth={390}>
        <Text>x</Text>
      </SlideInSubScreen>
    );
    await waitFor(() => expect(mockCloseCallbacks).toHaveLength(1));
    await rerender(
      <SlideInSubScreen isClosing={false} onClosed={onClosed} screenWidth={390}>
        <Text>x</Text>
      </SlideInSubScreen>
    );
    mockCloseCallbacks[0](false);
    expect(onClosed).not.toHaveBeenCalled();
  });

  it('does not slide out when re-opened before the reduce-motion lookup resolves', async () => {
    mockCloseCallbacks.length = 0;
    let resolveLookup: (reduced: boolean) => void = () => {};
    (AccessibilityInfo.isReduceMotionEnabled as jest.Mock).mockImplementationOnce(
      () =>
        new Promise<boolean>(resolve => {
          resolveLookup = resolve;
        })
    );
    const onClosed = jest.fn();
    const { rerender } = await render(
      <SlideInSubScreen isClosing onClosed={onClosed} screenWidth={390}>
        <Text>x</Text>
      </SlideInSubScreen>
    );
    await rerender(
      <SlideInSubScreen isClosing={false} onClosed={onClosed} screenWidth={390}>
        <Text>x</Text>
      </SlideInSubScreen>
    );
    await act(async () => {
      resolveLookup(false);
    });
    expect(mockCloseCallbacks).toHaveLength(0);
    expect(onClosed).not.toHaveBeenCalled();
  });

  it('calls onClosed once when the width changes mid-close', async () => {
    mockCloseCallbacks.length = 0;
    const onClosed = jest.fn();
    const { rerender } = await render(
      <SlideInSubScreen isClosing onClosed={onClosed} screenWidth={390}>
        <Text>x</Text>
      </SlideInSubScreen>
    );
    await waitFor(() => expect(mockCloseCallbacks).toHaveLength(1));
    await rerender(
      <SlideInSubScreen isClosing onClosed={onClosed} screenWidth={420}>
        <Text>x</Text>
      </SlideInSubScreen>
    );
    await waitFor(() => expect(mockCloseCallbacks).toHaveLength(2));
    mockCloseCallbacks[0](false);
    mockCloseCallbacks[1](true);
    expect(onClosed).toHaveBeenCalledTimes(1);
  });
});
