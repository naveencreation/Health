import React from 'react';
import { Text, Pressable, View, BackHandler } from 'react-native';
import { render, fireEvent, renderHook, act } from '@testing-library/react-native';
import {
  OverlayProvider,
  useOverlay,
  useOptionalOverlay,
  useOverlayActions,
  useOverlayState,
} from '../OverlayContext';

describe('OverlayContext', () => {
  it('does not re-render components that only use the actions when an overlay opens', async () => {
    let actionRenders = 0;
    let stateRenders = 0;
    let actions: ReturnType<typeof useOverlayActions> | undefined;
    const Actions = React.memo(function Actions() {
      actionRenders += 1;
      actions = useOverlayActions();
      return null;
    });
    const State = () => {
      stateRenders += 1;
      return <Text testID="open">{useOverlayState().activeModal?.type ?? 'none'}</Text>;
    };
    const { getByTestId } = await render(
      <OverlayProvider>
        <Actions />
        <State />
      </OverlayProvider>
    );
    const firstActions = actions;
    const rendersBefore = { action: actionRenders, state: stateRenders };

    await act(async () => {
      actions?.openModal({ type: 'waterTracker' });
    });
    await act(async () => {
      actions?.closeModal();
    });

    expect(getByTestId('open').props.children).toBe('none');
    expect(stateRenders).toBeGreaterThan(rendersBefore.state);
    expect(actionRenders).toBe(rendersBefore.action);
    expect(actions).toBe(firstActions);
  });

  it('keeps useOverlay working as the merge of state and actions', async () => {
    const { result } = await renderHook(() => useOverlay(), { wrapper: OverlayProvider });
    expect(typeof result.current.openModal).toBe('function');
    await act(async () => {
      result.current.openModal({ type: 'bmi' });
    });
    expect(result.current.activeModal?.type).toBe('bmi');
    expect(result.current.isOpen('bmi')).toBe(true);
  });

  it('throws error when useOverlay is called outside OverlayProvider', async () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
    await expect(async () => {
      await renderHook(() => useOverlay());
    }).rejects.toThrow('useOverlay must be used within an OverlayProvider');
    spy.mockRestore();
  });

  it('returns null when useOptionalOverlay is called outside OverlayProvider', async () => {
    const { result } = await renderHook(() => useOptionalOverlay());
    expect(result.current).toBeNull();
  });

  it('opens and closes modals, and reports isOpen correctly', async () => {
    const TestComponent = () => {
      const { activeModal, openModal, closeModal, isOpen } = useOverlay();
      return (
        <View>
          <Text testID="current-modal">{activeModal?.type ?? 'none'}</Text>
          <Text testID="is-food-open">{isOpen('foodLog') ? 'yes' : 'no'}</Text>
          <Pressable
            testID="btn-open-food"
            onPress={() => openModal({ type: 'foodLog', initialMeal: 'breakfast' })}
          />
          <Pressable testID="btn-close" onPress={closeModal} />
        </View>
      );
    };

    const { getByTestId } = await render(
      <OverlayProvider>
        <TestComponent />
      </OverlayProvider>
    );

    expect(getByTestId('current-modal').props.children).toBe('none');
    expect(getByTestId('is-food-open').props.children).toBe('no');

    // Open food log
    await act(async () => {
      fireEvent.press(getByTestId('btn-open-food'));
    });
    expect(getByTestId('current-modal').props.children).toBe('foodLog');
    expect(getByTestId('is-food-open').props.children).toBe('yes');

    // Close
    await act(async () => {
      fireEvent.press(getByTestId('btn-close'));
    });
    expect(getByTestId('current-modal').props.children).toBe('none');
    expect(getByTestId('is-food-open').props.children).toBe('no');
  });

  it('intercepts BackHandler when modal is active', async () => {
    let backPressHandler: any = null;
    jest.spyOn(BackHandler, 'addEventListener').mockImplementation((event: any, handler: any) => {
      if (event === 'hardwareBackPress') {
        backPressHandler = handler;
      }
      return { remove: jest.fn() } as any;
    });

    const { result } = await renderHook(() => useOverlay(), {
      wrapper: ({ children }: { children: React.ReactNode }) => (
        <OverlayProvider>{children}</OverlayProvider>
      ),
    });

    // When no modal is open, back press returns false (allows default Android exit/back)
    expect(backPressHandler).toBeDefined();
    expect(backPressHandler()).toBe(false);

    // Open a modal
    await act(async () => {
      result.current.openModal({ type: 'notifications' });
    });
    expect(result.current.isOpen('notifications')).toBe(true);

    // Back press should consume the event and close modal
    let handled = false;
    await act(async () => {
      handled = backPressHandler();
    });
    expect(handled).toBe(true);
    expect(result.current.activeModal).toBeNull();
  });
});
