import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { LiveSessionHeader, formatElapsed } from '../live/LiveSessionHeader';

jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

const base = {
  name: 'Push',
  paused: false,
  hasNote: false,
  finishing: false,
  getElapsedSec: () => 65,
  onMinimize: jest.fn(),
  onTogglePause: jest.fn(),
  onOpenNote: jest.fn(),
  onFinish: jest.fn(),
};

describe('LiveSessionHeader', () => {
  beforeEach(() => jest.clearAllMocks());

  it('shows IN PROGRESS with the clock and wires minimise, pause and finish', async () => {
    const view = await render(<LiveSessionHeader {...base} />);
    expect(view.getByText('IN PROGRESS')).toBeTruthy();
    expect(view.getByText('1:05')).toBeTruthy();
    await fireEvent.press(view.getByTestId('live-minimize-btn'));
    await fireEvent.press(view.getByTestId('live-pause-btn'));
    await fireEvent.press(view.getByTestId('live-finish-btn'));
    expect(base.onMinimize).toHaveBeenCalled();
    expect(base.onTogglePause).toHaveBeenCalled();
    expect(base.onFinish).toHaveBeenCalled();
  });

  it('shows PAUSED and a Resume label while paused', async () => {
    const view = await render(<LiveSessionHeader {...base} paused />);
    expect(view.getByText('PAUSED')).toBeTruthy();
    expect(view.getByLabelText('Resume workout timer')).toBeTruthy();
  });

  it('shows the past day instead of a clock for a backdated log', async () => {
    const view = await render(<LiveSessionHeader {...base} backdatedDate="Tue 17 Nov" />);
    expect(view.getByText('LOGGING · Tue 17 Nov')).toBeTruthy();
    expect(view.queryByTestId('live-pause-btn')).toBeNull();
  });

  it('formats the clock past an hour', () => {
    expect(formatElapsed(3912)).toBe('1:05:12');
    expect(formatElapsed(59)).toBe('0:59');
  });
});
