import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { RestDock } from '../RestDock';

jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('@/navigation/OverlayContext', () => ({ useBackHandler: jest.fn() }));

const baseProps = {
  restDurationSec: 90,
  restDoneAtMs: null,
  exerciseName: 'Bench Press',
  onExpired: jest.fn(),
  onAdjust: jest.fn(),
  onSkip: jest.fn(),
  onOpenSettings: jest.fn(),
};

describe('RestDock', () => {
  beforeEach(() => jest.clearAllMocks());

  it('renders nothing when no rest is running or just finished', async () => {
    const { queryByTestId } = await render(<RestDock {...baseProps} restEndsAtMs={null} />);
    expect(queryByTestId('rest-dock')).toBeNull();
    expect(queryByTestId('rest-done-banner')).toBeNull();
  });

  it('shows the countdown with labelled 44 px controls', async () => {
    const { getByTestId, getByText, getByLabelText } = await render(
      <RestDock {...baseProps} restEndsAtMs={Date.now() + 84_000} />
    );
    expect(getByTestId('rest-dock')).toBeTruthy();
    expect(getByText(/^1:2[34]$/)).toBeTruthy();

    await fireEvent.press(getByLabelText('Add 15 seconds to rest'));
    expect(baseProps.onAdjust).toHaveBeenCalledWith(15);
    await fireEvent.press(getByLabelText('Take 15 seconds off rest'));
    expect(baseProps.onAdjust).toHaveBeenCalledWith(-15);
    await fireEvent.press(getByLabelText('Skip rest'));
    expect(baseProps.onSkip).toHaveBeenCalled();
  });

  it('announces "Rest done" with the next set when a rest just finished', async () => {
    const { getByTestId, getByText } = await render(
      <RestDock
        {...baseProps}
        restEndsAtMs={null}
        restDoneAtMs={Date.now() - 500}
        nextSetLabel="Set 3"
      />
    );
    const banner = getByTestId('rest-done-banner');
    expect(banner.props.accessibilityLiveRegion).toBe('polite');
    expect(getByText('Rest done · Set 3 ready')).toBeTruthy();
  });
});
