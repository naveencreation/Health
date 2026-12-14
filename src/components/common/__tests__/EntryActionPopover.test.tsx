import React from 'react';
import { act, render } from '@testing-library/react-native';
import { EntryActionPopover, ENTRY_POPOVER_LOOKS } from '../EntryActionPopover';
import { isDeletableStepEntry } from '@/features/movement/services/stepHistory';
import { StepLogEntry } from '@/types';

const mockExitCallbacks: ((finished: boolean) => void)[] = [];

jest.mock('react-native-reanimated', () => {
  const ReactNative = require('react-native');
  return {
    __esModule: true,
    default: {
      View: ReactNative.View,
      createAnimatedComponent: (c: any) => c,
    },
    useSharedValue: (value: number) => require('react').useRef({ value }).current,
    useAnimatedStyle: (factory: () => unknown) => factory(),
    withTiming: (value: number, _config: unknown, cb?: (finished: boolean) => void) => {
      if (cb) mockExitCallbacks.push(cb);
      return value;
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

jest.mock('@expo/vector-icons', () => ({
  Ionicons: 'Ionicons',
}));

const makeEntry = (source: StepLogEntry['source']): StepLogEntry => ({
  id: 'step_1',
  steps: 500,
  durationMinutes: 5,
  caloriesBurned: 25,
  distanceKm: 0.4,
  loggedAt: '2026-10-02T10:00:00.000Z',
  source,
});

const renderPopover = (source: StepLogEntry['source']) =>
  render(
    <EntryActionPopover
      visible
      positionY={200}
      look={ENTRY_POPOVER_LOOKS.step}
      deleteDisabledNote={
        isDeletableStepEntry(makeEntry(source)) ? undefined : 'Synced from Health Connect'
      }
      onDelete={jest.fn()}
      onClose={jest.fn()}
    />
  );

describe('EntryActionPopover step look', () => {
  test('shows Delete for a manual entry', async () => {
    const { getByText, queryByText } = await renderPopover('manual');
    expect(getByText('Delete')).toBeTruthy();
    expect(queryByText('Synced from Health Connect')).toBeNull();
  });

  test('shows Delete for derived (synthetic) and source-less entries, which the user can remove', async () => {
    const synthetic = await renderPopover('synthetic');
    expect(synthetic.getByText('Delete')).toBeTruthy();
    const legacy = await renderPopover(undefined);
    expect(legacy.getAllByText('Delete').length).toBeGreaterThan(0);
  });

  test('shows the synced note and no Delete for Health Connect entries', async () => {
    const { getByText, queryByText } = await renderPopover('health_connect');
    expect(getByText('Synced from Health Connect')).toBeTruthy();
    expect(queryByText('Delete')).toBeNull();
  });
});

describe('EntryActionPopover edit row', () => {
  test('draws Edit only when onEdit is given', async () => {
    const withEdit = await render(
      <EntryActionPopover
        visible
        positionY={200}
        look={ENTRY_POPOVER_LOOKS.water}
        onEdit={jest.fn()}
        onDelete={jest.fn()}
        onClose={jest.fn()}
      />
    );
    expect(withEdit.getByText('Edit')).toBeTruthy();
    const without = await renderPopover('manual');
    expect(without.queryByText('Edit')).toBeNull();
  });
});

describe('EntryActionPopover exit', () => {
  const tree = (visible: boolean, onClose = jest.fn()) => (
    <EntryActionPopover
      visible={visible}
      positionY={200}
      look={ENTRY_POPOVER_LOOKS.water}
      onEdit={jest.fn()}
      onDelete={jest.fn()}
      onClose={onClose}
    />
  );

  beforeEach(() => {
    mockExitCallbacks.length = 0;
  });

  test('stays mounted through the fade-out, then unmounts when it finishes', async () => {
    const view = await render(tree(true));
    expect(view.getByText('Delete')).toBeTruthy();
    await view.rerender(tree(false));
    // still drawn while it fades out
    expect(view.getByText('Delete')).toBeTruthy();
    expect(mockExitCallbacks).toHaveLength(1);
    await act(async () => {
      mockExitCallbacks[0](true);
    });
    expect(view.queryByText('Delete')).toBeNull();
  });

  test('keeps drawing the last menu while closing, even if its props are gone', async () => {
    const view = await render(
      <EntryActionPopover
        visible
        positionY={200}
        look={ENTRY_POPOVER_LOOKS.step}
        deleteDisabledNote="Synced from Health Connect"
        onDelete={jest.fn()}
        onClose={jest.fn()}
      />
    );
    await view.rerender(tree(false));
    // the closing menu shows the note it had, not the new props' Edit and Delete rows
    expect(view.getByText('Synced from Health Connect')).toBeTruthy();
    expect(view.queryByText('Edit')).toBeNull();
  });

  test('a re-open during the fade-out is not unmounted by the stale exit', async () => {
    const view = await render(tree(true));
    await view.rerender(tree(false));
    await view.rerender(tree(true));
    await act(async () => {
      mockExitCallbacks[0](true);
    });
    expect(view.getByText('Delete')).toBeTruthy();
  });
});
