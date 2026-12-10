import React from 'react';
import { act, fireEvent, render } from '@testing-library/react-native';
import { RestDock } from '../RestDock';

jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('@/utils/haptics', () => ({
  haptics: {
    selection: jest.fn(() => Promise.resolve()),
    impactLight: jest.fn(() => Promise.resolve()),
    impactMedium: jest.fn(() => Promise.resolve()),
    impactHeavy: jest.fn(() => Promise.resolve()),
    success: jest.fn(() => Promise.resolve()),
    warning: jest.fn(() => Promise.resolve()),
  },
}));
import { haptics } from '@/utils/haptics';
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
    expect(getByTestId('rest-drain-bar')).toBeTruthy();
    expect(getByText(/^1:2[34]$/)).toBeTruthy();
    expect(getByText('RESTING')).toBeTruthy();
    expect(getByText('TAP TO CHANGE')).toBeTruthy();
    expect(getByText('Skip to start your next set sooner.')).toBeTruthy();

    await fireEvent.press(getByLabelText('Add 15 seconds to rest'));
    expect(baseProps.onAdjust).toHaveBeenCalledWith(15);
    await fireEvent.press(getByLabelText('Take 15 seconds off rest'));
    expect(baseProps.onAdjust).toHaveBeenCalledWith(-15);
    await fireEvent.press(getByLabelText('Skip rest'));
    expect(baseProps.onSkip).toHaveBeenCalled();
  });

  it('shows sets done beside the countdown and no elapsed readout', async () => {
    const { getByText, queryByText } = await render(
      <RestDock
        {...baseProps}
        restEndsAtMs={Date.now() + 84_000}
        getElapsedSec={() => 125}
        setsDone={2}
        setsTotal={12}
      />
    );
    expect(queryByText('2:05')).toBeNull();
    expect(getByText('2/12')).toBeTruthy();
    expect(queryByText('ELAPSED')).toBeNull();
    expect(getByText('SETS')).toBeTruthy();
  });

  it('opens the rest settings when the timer card is tapped', async () => {
    const { getByTestId } = await render(
      <RestDock {...baseProps} restEndsAtMs={Date.now() + 84_000} />
    );
    await fireEvent.press(getByTestId('rest-open-settings'));
    expect(baseProps.onOpenSettings).toHaveBeenCalled();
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

  describe('last-3-seconds haptics follow the vibrate setting', () => {
    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    const runIntoLastSeconds = async (vibrate?: boolean) => {
      await render(
        <RestDock
          {...baseProps}
          restEndsAtMs={Date.now() + 5_000}
          {...(vibrate === undefined ? {} : { vibrate })}
        />
      );
      await act(async () => {
        jest.advanceTimersByTime(2_500);
      });
    };

    it('buzzes when vibrate is on', async () => {
      await runIntoLastSeconds(true);
      expect(haptics.impactLight).toHaveBeenCalled();
    });

    it('stays silent when vibrate is off or omitted', async () => {
      await runIntoLastSeconds(false);
      await runIntoLastSeconds();
      expect(haptics.impactLight).not.toHaveBeenCalled();
    });
  });
});
