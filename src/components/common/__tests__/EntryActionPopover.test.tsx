import React from 'react';
import { render } from '@testing-library/react-native';
import { EntryActionPopover, ENTRY_POPOVER_LOOKS } from '../EntryActionPopover';
import { isDeletableStepEntry } from '@/features/movement/services/stepHistory';
import { StepLogEntry } from '@/types';

jest.mock('react-native-reanimated', () => {
  const ReactNative = require('react-native');
  return {
    __esModule: true,
    default: {
      View: ReactNative.View,
      createAnimatedComponent: (c: any) => c,
    },
    FadeIn: { duration: () => ({}) },
    FadeOut: { duration: () => ({}) },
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
