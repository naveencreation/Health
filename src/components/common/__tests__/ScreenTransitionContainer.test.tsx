import React from 'react';
import { Text } from 'react-native';
import { render } from '@testing-library/react-native';

// Every value the shared value was set to, in order
const mockWrites: number[] = [];
// What withTiming reports as the value right after it starts (a mid-flight animation is < 1)
let mockTimingResult = 0.5;

jest.mock('react-native-reanimated', () => {
  const ReactNative = require('react-native');
  return {
    __esModule: true,
    default: { View: ReactNative.View },
    useSharedValue: (initial: number) => {
      const ref = (require('react').useRef as any)(null);
      if (!ref.current) {
        let current = initial;
        ref.current = {
          get value() {
            return current;
          },
          set value(next: number) {
            mockWrites.push(next);
            current = next;
          },
        };
      }
      return ref.current;
    },
    useAnimatedStyle: (factory: () => unknown) => factory(),
    useReducedMotion: () => false,
    withTiming: () => mockTimingResult,
    interpolate: (_v: number, _i: number[], output: number[]) => output[0],
    Easing: {
      out: (fn: any) => fn,
      inOut: (fn: any) => fn,
      in: (fn: any) => fn,
      cubic: (t: number) => t,
      bezier: () => ({ factory: () => (t: number) => t }),
    },
  };
});

import { ScreenTransitionContainer } from '../ScreenTransitionContainer';

const tree = (key: string) => (
  <ScreenTransitionContainer transitionKey={key}>
    <Text>{key}</Text>
  </ScreenTransitionContainer>
);

describe('ScreenTransitionContainer', () => {
  beforeEach(() => {
    mockWrites.length = 0;
    mockTimingResult = 0.5;
  });

  it('starts the entrance from 0 before the first paint', async () => {
    await render(tree('a'));
    // Reset to 0, then the timing: no frame shows the finished state first
    expect(mockWrites).toEqual([0, 0.5]);
  });

  it('carries on from the current value when the key changes mid-transition', async () => {
    const view = await render(tree('a'));
    mockWrites.length = 0;
    await view.rerender(tree('b'));
    // No hard reset to 0: only a new timing from where it is
    expect(mockWrites).toEqual([0.5]);
  });

  it('starts over when the previous transition had settled', async () => {
    mockTimingResult = 1;
    const view = await render(tree('a'));
    mockWrites.length = 0;
    await view.rerender(tree('b'));
    expect(mockWrites).toEqual([0, 1]);
  });
});
