import React from 'react';
import { Text } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { BottomSheet } from '../BottomSheet';

jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('@/navigation/OverlayContext', () => ({ useBackHandler: jest.fn() }));

const METRICS = {
  frame: { x: 0, y: 0, width: 360, height: 800 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

const tree = (visible: boolean, onClose: () => void) => (
  <SafeAreaProvider initialMetrics={METRICS}>
    <BottomSheet visible={visible} onClose={onClose} title="Sheet" testID="sheet">
      <Text>Body</Text>
    </BottomSheet>
  </SafeAreaProvider>
);

describe('BottomSheet', () => {
  it('mounts the panel and its content, reachable and interactive, once visible', async () => {
    const view = await render(tree(true, jest.fn()));
    // Reanimated is mocked here (shared values are not live), so assert presence and reachability
    expect(view.getByTestId('sheet-panel')).toBeTruthy();
    expect(view.getByText('Body')).toBeTruthy();
    expect(view.getByTestId('sheet').props.pointerEvents).toBe('auto');
  });

  it('closes when visible', async () => {
    const onClose = jest.fn();
    const view = await render(tree(true, onClose));
    await fireEvent.press(view.getByLabelText('Close sheet'));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(view.getByTestId('sheet').props.pointerEvents).toBe('auto');
  });

  it('ignores presses and blocks touches during the exit animation', async () => {
    const onClose = jest.fn();
    const view = await render(tree(true, onClose));
    await view.rerender(tree(false, onClose));
    // still mounted while exiting
    expect(view.getByTestId('sheet', { includeHiddenElements: true }).props.pointerEvents).toBe(
      'none'
    );
    await fireEvent.press(view.getByLabelText('Close sheet', { includeHiddenElements: true }));
    await fireEvent.press(view.getByLabelText('Close', { includeHiddenElements: true }));
    expect(onClose).not.toHaveBeenCalled();
  });
});
