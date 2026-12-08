import React from 'react';
import { render } from '@testing-library/react-native';
import * as Reanimated from 'react-native-reanimated';
import { AnimatedProgressBar } from '../AnimatedProgressBar';
import { AnimatedSvgRing } from '../AnimatedSvgRing';

jest.mock('@/hooks/useMotionPreference', () => ({ useMotionPreference: () => false }));

describe('default easing is referentially stable', () => {
  let spy: jest.SpyInstance;
  beforeEach(() => {
    spy = jest.spyOn(Reanimated, 'withTiming');
  });
  afterEach(() => spy.mockRestore());

  it('AnimatedProgressBar does not restart the fill on a same-progress re-render', async () => {
    const view = await render(<AnimatedProgressBar progress={0.5} />);
    const initial = spy.mock.calls.length;
    await view.rerender(<AnimatedProgressBar progress={0.5} />);
    await view.rerender(<AnimatedProgressBar progress={0.5} />);
    expect(spy.mock.calls.length).toBe(initial);
    await view.rerender(<AnimatedProgressBar progress={0.8} />);
    expect(spy.mock.calls.length).toBe(initial + 1);
  });

  it('AnimatedSvgRing does not restart the fill on a same-progress re-render', async () => {
    const view = await render(
      <AnimatedSvgRing size={40} strokeWidth={4} progress={0.5} strokeColor="#000" />
    );
    const initial = spy.mock.calls.length;
    await view.rerender(
      <AnimatedSvgRing size={40} strokeWidth={4} progress={0.5} strokeColor="#000" />
    );
    expect(spy.mock.calls.length).toBe(initial);
    await view.rerender(
      <AnimatedSvgRing size={40} strokeWidth={4} progress={0.9} strokeColor="#000" />
    );
    expect(spy.mock.calls.length).toBe(initial + 1);
  });
});
