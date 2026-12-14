import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { WaterEntryEditSheet, type WaterEntryEditTarget } from '../WaterEntryEditSheet';

jest.mock('@expo/vector-icons', () => ({
  Ionicons: () => null,
  MaterialCommunityIcons: () => null,
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const entry: WaterEntryEditTarget = { amountMl: 250, beverageType: 'water' };

describe('WaterEntryEditSheet', () => {
  it('reopening the same entry after an unsaved change shows the original volume', async () => {
    const props = { variant: 'card' as const, onSave: jest.fn(), onClose: jest.fn() };
    const screen = await render(<WaterEntryEditSheet {...props} entry={entry} />);
    expect(screen.getByText('250')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Increase 50 mL'));
    // The value rolls digit by digit for a moment, so read it by its label
    expect(screen.getByLabelText('300')).toBeTruthy();

    await screen.rerender(<WaterEntryEditSheet {...props} entry={null} />);

    await screen.rerender(<WaterEntryEditSheet {...props} entry={entry} />);
    expect(screen.getByLabelText('250')).toBeTruthy();
  });
});
