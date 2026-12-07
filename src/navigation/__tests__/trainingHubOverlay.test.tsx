import React from 'react';
import { Pressable, Text } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { OverlayProvider, useOverlay } from '../OverlayContext';
import { SLIDE_IN_MODALS } from '../types';

const Harness: React.FC = () => {
  const { activeModal, openModal, dismissModal, finishDismiss, isOpen } = useOverlay();
  return (
    <>
      <Pressable testID="open-hub" onPress={() => openModal({ type: 'trainingHub' })}>
        <Text>Open Hub</Text>
      </Pressable>
      <Pressable testID="close-hub" onPress={dismissModal}>
        <Text>Dismiss Hub</Text>
      </Pressable>
      <Pressable testID="finish-hub" onPress={finishDismiss}>
        <Text>Finish Dismiss</Text>
      </Pressable>
      <Text testID="hub-open">{isOpen('trainingHub') ? 'open' : 'closed'}</Text>
      <Text testID="active-type">{activeModal?.type ?? 'none'}</Text>
    </>
  );
};

describe('Option B trainingHub overlay integration', () => {
  it('registers trainingHub in SLIDE_IN_MODALS and animates open/dismiss', async () => {
    expect(SLIDE_IN_MODALS).toContain('trainingHub');

    const { getByTestId } = await render(
      <OverlayProvider>
        <Harness />
      </OverlayProvider>
    );

    expect(getByTestId('hub-open').props.children).toBe('closed');
    await fireEvent.press(getByTestId('open-hub'));
    expect(getByTestId('hub-open').props.children).toBe('open');
    expect(getByTestId('active-type').props.children).toBe('trainingHub');

    await fireEvent.press(getByTestId('close-hub'));
    await fireEvent.press(getByTestId('finish-hub'));
    expect(getByTestId('active-type').props.children).toBe('none');
  });
});
