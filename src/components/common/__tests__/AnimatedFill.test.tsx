import React from 'react';
import { StyleSheet } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import * as Reanimated from 'react-native-reanimated';
import { AnimatedProgressBar } from '../AnimatedProgressBar';
import { AnimatedSvgRing } from '../AnimatedSvgRing';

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

describe('AnimatedProgressBar fill', () => {
  it('slides a full-width fill with translateX instead of animating width', async () => {
    const view = await render(<AnimatedProgressBar progress={0.5} />);
    const track = view.root!;
    await fireEvent(track, 'layout', {
      nativeEvent: { layout: { x: 0, y: 0, width: 200, height: 6 } },
    });
    await view.rerender(<AnimatedProgressBar progress={0.5} />);
    const fill = view.root!.children[0] as unknown as { props: { style: unknown } };
    const style = StyleSheet.flatten(fill.props.style) as Record<string, unknown>;
    expect(style.width).toBe('100%');
    expect(style.transform).toEqual([{ translateX: -100 }]);
    expect(style.opacity).toBe(1);
  });
});
