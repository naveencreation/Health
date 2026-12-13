import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import { WaterHistoryCard } from '../WaterHistoryCard';

jest.mock('@expo/vector-icons', () => ({
  Ionicons: () => null,
  MaterialCommunityIcons: () => null,
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const mockRemove = jest.fn();
jest.mock('../../hooks/useHydration', () => ({
  useHydration: () => ({
    date: '2026-11-10',
    currentWaterMl: 450,
    loggedTotalMl: 450,
    waterEntries: [
      { id: 'w1', amountMl: 250, beverageType: 'water', loggedAt: '2026-11-10T08:00:00.000Z' },
      { id: 'w2', amountMl: 200, beverageType: 'water', loggedAt: '2026-11-10T09:00:00.000Z' },
    ],
    removeWaterEntry: mockRemove,
    updateWaterEntry: jest.fn(),
  }),
}));

describe('WaterHistoryCard', () => {
  beforeEach(() => jest.clearAllMocks());

  it('shows the day total and drink count under the title', async () => {
    const screen = await render(<WaterHistoryCard onViewAll={jest.fn()} />);
    expect(screen.getByText('450 mL · 2 drinks')).toBeTruthy();
    expect(screen.getByText('View all')).toBeTruthy();
  });

  it('tapping a row opens the edit sheet for that entry', async () => {
    const screen = await render(<WaterHistoryCard onViewAll={jest.fn()} />);
    expect(screen.queryByText('Edit Water Entry')).toBeNull();

    await fireEvent.press(screen.getByLabelText('Edit 200 mL Water entry'));
    await waitFor(() => expect(screen.getAllByText('Edit Water Entry').length).toBeGreaterThan(0));
  });

  it('deletes an entry with the trash button only after confirming', async () => {
    const screen = await render(<WaterHistoryCard onViewAll={jest.fn()} />);

    await fireEvent.press(screen.getByLabelText('Delete 250 mL Water entry'));
    expect(mockRemove).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByLabelText('Confirm delete entry'));
    expect(mockRemove).toHaveBeenCalledWith('w1', '2026-11-10');
  });

  it('cancelling the confirmation keeps the entry', async () => {
    const screen = await render(<WaterHistoryCard onViewAll={jest.fn()} />);

    await fireEvent.press(screen.getByLabelText('Delete 200 mL Water entry'));
    await fireEvent.press(screen.getByLabelText('Cancel delete'));

    expect(mockRemove).not.toHaveBeenCalled();
  });
});
