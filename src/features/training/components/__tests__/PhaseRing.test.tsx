import React from 'react';
import { render } from '@testing-library/react-native';
import * as Reanimated from 'react-native-reanimated';
import { PhaseRing } from '../PhaseRing';

jest.mock('react-native-svg', () => {
  const Stub = ({ children }: any) => children ?? null;
  return new Proxy({ __esModule: true, default: Stub } as Record<string, unknown>, {
    get: (target, key) => (key in target ? target[key as string] : Stub),
  });
});

const base = {
  phaseKey: 0,
  durMs: 30000,
  size: 100,
  strokeWidth: 8,
  color: '#000',
  testID: 'ring',
};

describe('PhaseRing', () => {
  let spy: jest.SpyInstance;
  beforeEach(() => {
    spy = jest.spyOn(Reanimated, 'withTiming');
  });
  afterEach(() => spy.mockRestore());

  it('runs one linear timing over the time left, and ignores clock re-renders', async () => {
    const view = await render(
      <PhaseRing {...base} running getLeftMs={() => 12000} leftMs={12000} />
    );
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy.mock.calls[0][0]).toBe(1);
    expect(spy.mock.calls[0][1]).toMatchObject({ duration: 12000 });

    // The 1 Hz text ticks re-render with a new leftMs: the ring is not retargeted
    await view.rerender(<PhaseRing {...base} running getLeftMs={() => 11000} leftMs={11000} />);
    await view.rerender(<PhaseRing {...base} running getLeftMs={() => 10000} leftMs={10000} />);
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('restarts on a new phase, holds while paused, and resumes from the clock', async () => {
    const view = await render(
      <PhaseRing {...base} running getLeftMs={() => 30000} leftMs={30000} />
    );
    spy.mockClear();
    await view.rerender(
      <PhaseRing {...base} phaseKey={1} running getLeftMs={() => 20000} leftMs={20000} />
    );
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy.mock.calls[0][1]).toMatchObject({ duration: 20000 });

    spy.mockClear();
    await view.rerender(
      <PhaseRing {...base} phaseKey={1} running={false} getLeftMs={() => 15000} leftMs={15000} />
    );
    expect(spy).not.toHaveBeenCalled();

    await view.rerender(
      <PhaseRing {...base} phaseKey={1} running getLeftMs={() => 15000} leftMs={15000} />
    );
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy.mock.calls[0][1]).toMatchObject({ duration: 15000 });
  });
});
