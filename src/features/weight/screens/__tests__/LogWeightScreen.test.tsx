import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { LogWeightScreen } from '../LogWeightScreen';

jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const mockLogWeight = jest.fn();
const mockUpdateWeightEntry = jest.fn();
const mockDeleteWeightEntry = jest.fn();
const mockUpdateGoals = jest.fn();
jest.mock('@/context', () => ({
  useDailyLog: () => ({
    dailyLogs: {},
    selectedDate: '2026-11-10',
    todayStr: '2026-11-10',
    currentLog: { date: '2026-11-10', weightKg: 70 },
    logWeight: mockLogWeight,
    updateWeightEntry: mockUpdateWeightEntry,
    deleteWeightEntry: mockDeleteWeightEntry,
  }),
  useGoals: () => ({
    userGoals: { weightUnit: 'kg', currentWeightKg: 70 },
    updateGoals: mockUpdateGoals,
  }),
}));

describe('LogWeightScreen', () => {
  beforeEach(() => jest.clearAllMocks());

  it('saves the stepped weight for the selected day', async () => {
    const onClose = jest.fn();
    const screen = await render(<LogWeightScreen onClose={onClose} />);
    await fireEvent.press(screen.getByLabelText('Increase by 0.1 kg'));
    await fireEvent.press(screen.getByLabelText('Save Weigh-In'));

    expect(mockLogWeight).toHaveBeenCalledWith(70.1, '2026-11-10', undefined);
    expect(onClose).toHaveBeenCalled();
  });

  it('logging for an older day sends that date and never edits the goals itself', async () => {
    const screen = await render(<LogWeightScreen targetDate="2026-11-03" onClose={jest.fn()} />);
    await fireEvent.press(screen.getByLabelText('Save Weigh-In'));

    expect(mockLogWeight).toHaveBeenCalledWith(70, '2026-11-03', undefined);
    // Whether the current weight moves is decided by the log mutation, not by this form
    expect(mockUpdateGoals).not.toHaveBeenCalled();
  });

  it('editing an entry updates it in place and Delete removes it', async () => {
    const onClose = jest.fn();
    const screen = await render(
      <LogWeightScreen
        targetEntryId="w1"
        targetDate="2026-11-03"
        initialWeight={69.5}
        onClose={onClose}
      />
    );
    await fireEvent.press(screen.getByLabelText('Save Weigh-In'));
    expect(mockUpdateWeightEntry).toHaveBeenCalledWith(
      'w1',
      { weightKg: 69.5, note: undefined },
      '2026-11-03',
      '2026-11-03'
    );
    expect(mockLogWeight).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByLabelText('Delete entry'));
    expect(mockDeleteWeightEntry).toHaveBeenCalledWith('w1', '2026-11-03');
  });
});
