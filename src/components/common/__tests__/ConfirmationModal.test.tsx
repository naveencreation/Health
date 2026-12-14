import React from 'react';
import { Text } from 'react-native';
import { act, render } from '@testing-library/react-native';

const mockTimings: { to: number; cb?: (finished: boolean) => void }[] = [];

jest.mock('react-native-reanimated', () => {
  const ReactNative = require('react-native');
  return {
    __esModule: true,
    default: { View: ReactNative.View },
    useSharedValue: (value: number) => require('react').useRef({ value }).current,
    useAnimatedStyle: (factory: () => unknown) => factory(),
    useReducedMotion: () => false,
    withTiming: (to: number, _config: unknown, cb?: (finished: boolean) => void) => {
      mockTimings.push({ to, cb });
      return to;
    },
    runOnJS: (fn: any) => fn,
    Easing: {
      out: (fn: any) => fn,
      inOut: (fn: any) => fn,
      in: (fn: any) => fn,
      cubic: (t: number) => t,
      bezier: () => ({ factory: () => (t: number) => t }),
    },
  };
});
jest.mock('@expo/vector-icons', () => ({ Ionicons: 'Ionicons' }));
jest.mock('@/components/profile/ProfileUI', () => {
  const { Text, Pressable } = require('react-native');
  return {
    ProfileButton: ({ label, onPress }: any) => (
      <Pressable onPress={onPress} accessibilityLabel={label}>
        <Text>{label}</Text>
      </Pressable>
    ),
    dialogCard: {},
    sheetStyles: { centeredScrim: {}, backdrop: {}, dialogTitle: {}, dialogMessage: {} },
  };
});

import { ConfirmationModal } from '../ConfirmationModal';

const tree = (visible: boolean, title = 'Delete entry?') => (
  <ConfirmationModal
    visible={visible}
    title={title}
    message="This cannot be undone"
    onConfirm={jest.fn()}
    onCancel={jest.fn()}
  />
);

describe('ConfirmationModal', () => {
  beforeEach(() => {
    mockTimings.length = 0;
  });

  it('draws nothing while closed', async () => {
    const view = await render(tree(false));
    expect(view.queryByText('Delete entry?')).toBeNull();
  });

  it('stays mounted through its exit, then unmounts when the fade finishes', async () => {
    const view = await render(tree(true));
    expect(view.getByText('Delete entry?')).toBeTruthy();
    await view.rerender(tree(false));
    expect(view.getByText('Delete entry?')).toBeTruthy();
    const exit = mockTimings.filter(t => t.to === 0);
    expect(exit).toHaveLength(1);
    await act(async () => {
      exit[0].cb?.(true);
    });
    expect(view.queryByText('Delete entry?')).toBeNull();
  });

  it('keeps showing the text it had while closing', async () => {
    const view = await render(tree(true, 'First title'));
    await view.rerender(tree(false, 'Changed title'));
    expect(view.getByText('First title')).toBeTruthy();
    expect(view.queryByText('Changed title')).toBeNull();
  });

  it('does not unmount when it is re-opened before the exit finishes', async () => {
    const view = await render(tree(true));
    await view.rerender(tree(false));
    await view.rerender(tree(true));
    await act(async () => {
      mockTimings.find(t => t.to === 0)?.cb?.(true);
    });
    expect(view.getByText('Delete entry?')).toBeTruthy();
  });
});
