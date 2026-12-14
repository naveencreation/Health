import React from 'react';
import { act, render } from '@testing-library/react-native';
import { Text } from 'react-native';

// Every withTiming completion callback, in call order, tagged with its target value
const mockCallbacks: { to: number; cb: (finished: boolean) => void }[] = [];
let mockReduced = false;

jest.mock('react-native-reanimated', () => {
  const ReactNative = require('react-native');
  return {
    __esModule: true,
    default: {
      View: ReactNative.View,
    },
    useSharedValue: (value: number) => require('react').useRef({ value }).current,
    useAnimatedStyle: (factory: () => unknown) => factory(),
    useReducedMotion: () => mockReduced,
    withTiming: (value: number, _config: unknown, cb?: (finished: boolean) => void) => {
      if (cb) mockCallbacks.push({ to: value, cb });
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

import { SlideInSubScreen, DeferUntilOpened, useAfterTransition } from '../SlideInSubScreen';

const closeCallbacks = () => mockCallbacks.filter(c => c.to !== 0);
const openCallbacks = () => mockCallbacks.filter(c => c.to === 0);

describe('SlideInSubScreen component', () => {
  beforeEach(() => {
    mockCallbacks.length = 0;
    mockReduced = false;
  });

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
    const onClosed = jest.fn();
    await render(
      <SlideInSubScreen isClosing onClosed={onClosed} screenWidth={390}>
        <Text>x</Text>
      </SlideInSubScreen>
    );
    expect(closeCallbacks()).toHaveLength(1);
    closeCallbacks()[0].cb(false);
    expect(onClosed).toHaveBeenCalledTimes(1);
  });

  it('does not call onClosed when the screen was re-opened mid-close', async () => {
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
    closeCallbacks()[0].cb(false);
    expect(onClosed).not.toHaveBeenCalled();
  });

  it('calls onClosed once when the width changes mid-close', async () => {
    const onClosed = jest.fn();
    const { rerender } = await render(
      <SlideInSubScreen isClosing onClosed={onClosed} screenWidth={390}>
        <Text>x</Text>
      </SlideInSubScreen>
    );
    await rerender(
      <SlideInSubScreen isClosing onClosed={onClosed} screenWidth={420}>
        <Text>x</Text>
      </SlideInSubScreen>
    );
    expect(closeCallbacks()).toHaveLength(2);
    closeCallbacks()[0].cb(false);
    closeCallbacks()[1].cb(true);
    expect(onClosed).toHaveBeenCalledTimes(1);
  });

  it('closes at once under reduced motion, with no animation to wait for', async () => {
    mockReduced = true;
    const onClosed = jest.fn();
    await render(
      <SlideInSubScreen isClosing onClosed={onClosed} screenWidth={390}>
        <Text>x</Text>
      </SlideInSubScreen>
    );
    expect(onClosed).toHaveBeenCalledTimes(1);
    expect(mockCallbacks).toHaveLength(0);
  });

  describe('opening', () => {
    it('calls onOpened once, when the slide-in has finished', async () => {
      const onOpened = jest.fn();
      await render(
        <SlideInSubScreen
          isClosing={false}
          onClosed={jest.fn()}
          onOpened={onOpened}
          screenWidth={390}
        >
          <Text>x</Text>
        </SlideInSubScreen>
      );
      expect(onOpened).not.toHaveBeenCalled();
      expect(openCallbacks()).toHaveLength(1);
      await act(async () => {
        openCallbacks()[0].cb(true);
        openCallbacks()[0].cb(true);
      });
      expect(onOpened).toHaveBeenCalledTimes(1);
    });

    it('does not report an interrupted slide-in as opened', async () => {
      const onOpened = jest.fn();
      jest.useFakeTimers();
      try {
        await render(
          <SlideInSubScreen
            isClosing={false}
            onClosed={jest.fn()}
            onOpened={onOpened}
            screenWidth={390}
          >
            <Text>x</Text>
          </SlideInSubScreen>
        );
        await act(async () => {
          openCallbacks()[0].cb(false);
        });
        expect(onOpened).not.toHaveBeenCalled();
      } finally {
        jest.useRealTimers();
      }
    });

    it('reports opened at once under reduced motion', async () => {
      mockReduced = true;
      const onOpened = jest.fn();
      await render(
        <SlideInSubScreen
          isClosing={false}
          onClosed={jest.fn()}
          onOpened={onOpened}
          screenWidth={390}
        >
          <Text>x</Text>
        </SlideInSubScreen>
      );
      expect(onOpened).toHaveBeenCalledTimes(1);
    });

    it('defers heavy children until the slide-in has finished', async () => {
      const Probe = () => <Text>{useAfterTransition() ? 'settled' : 'sliding'}</Text>;
      const view = await render(
        <SlideInSubScreen isClosing={false} onClosed={jest.fn()} screenWidth={390}>
          <Probe />
          <DeferUntilOpened fallback={<Text>skeleton</Text>}>
            <Text>chart</Text>
          </DeferUntilOpened>
        </SlideInSubScreen>
      );
      expect(view.getByText('sliding')).toBeTruthy();
      expect(view.getByText('skeleton')).toBeTruthy();
      expect(view.queryByText('chart')).toBeNull();
      await act(async () => {
        openCallbacks()[0].cb(true);
      });
      expect(view.getByText('settled')).toBeTruthy();
      expect(view.getByText('chart')).toBeTruthy();
      expect(view.queryByText('skeleton')).toBeNull();
    });

    it('treats a screen outside any slide-in as settled', async () => {
      const view = await render(
        <DeferUntilOpened fallback={<Text>skeleton</Text>}>
          <Text>chart</Text>
        </DeferUntilOpened>
      );
      expect(view.getByText('chart')).toBeTruthy();
    });
  });
});
