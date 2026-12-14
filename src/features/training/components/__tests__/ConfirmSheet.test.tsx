import React from 'react';
import { act, fireEvent, render } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ConfirmSheet } from '../sheets/ConfirmSheet';
import { emulateTimingCallbacks } from '@/components/motion/testing/timingTestUtils';

jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('@/navigation/OverlayContext', () => ({ useBackHandler: jest.fn() }));

const METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

const renderSheet = (props: Partial<React.ComponentProps<typeof ConfirmSheet>>) =>
  render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <ConfirmSheet
        visible
        title="Discard workout?"
        body="Everything is lost."
        confirmLabel="Hold to discard"
        cancelLabel="Keep training"
        destructive
        onConfirm={jest.fn()}
        onCancel={jest.fn()}
        testID="cs"
        {...props}
      />
    </SafeAreaProvider>
  );

describe('ConfirmSheet', () => {
  it('confirms with a tap by default', async () => {
    const onConfirm = jest.fn();
    const { getByTestId } = await renderSheet({ onConfirm });
    await fireEvent.press(getByTestId('cs-confirm'));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('with holdToConfirm, a tap does nothing and a full hold confirms once', async () => {
    jest.useFakeTimers();
    // The hold now confirms from the fill's completion callback, which the mock never runs
    const restore = emulateTimingCallbacks();
    try {
      const onConfirm = jest.fn();
      const { getByTestId } = await renderSheet({ onConfirm, holdToConfirm: true });
      const btn = getByTestId('cs-confirm');
      await fireEvent(btn, 'pressIn');
      await fireEvent(btn, 'pressOut');
      await act(async () => {
        jest.advanceTimersByTime(1000);
      });
      expect(onConfirm).not.toHaveBeenCalled();

      await fireEvent(btn, 'pressIn');
      await act(async () => {
        jest.advanceTimersByTime(700);
      });
      expect(onConfirm).toHaveBeenCalledTimes(1);
    } finally {
      restore();
      jest.useRealTimers();
    }
  });
});
