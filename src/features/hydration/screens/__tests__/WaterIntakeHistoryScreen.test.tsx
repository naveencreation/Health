import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import { WaterIntakeHistoryScreen } from '../WaterIntakeHistoryScreen';

jest.mock('@expo/vector-icons', () => ({
  Ionicons: () => null,
  MaterialCommunityIcons: () => null,
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const mockRemove = jest.fn();
const mockLogs: Record<string, unknown> = {};
for (let i = 1; i <= 20; i++) {
  const day = String(i).padStart(2, '0');
  mockLogs[`2026-10-${day}`] = {
    waterMl: 250,
    waterEntries: [
      {
        id: `e${i}`,
        amountMl: 250,
        beverageType: 'water',
        loggedAt: `2026-10-${day}T08:00:00.000Z`,
      },
    ],
  };
}

jest.mock('@/context', () => ({
  useDailyLog: () => ({
    dailyLogs: mockLogs,
    selectedDate: '2026-10-20',
    removeWaterEntry: mockRemove,
    updateWaterEntry: jest.fn(),
    addWater: jest.fn(),
  }),
}));

describe('WaterIntakeHistoryScreen', () => {
  beforeEach(() => jest.clearAllMocks());

  it('virtualizes the day list', async () => {
    const screen = await render(<WaterIntakeHistoryScreen onBack={jest.fn()} />);
    const rows = screen.getAllByLabelText(/^Edit 250 mL Water entry$/);
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.length).toBeLessThan(20);
  });

  it('tapping a row opens the edit sheet', async () => {
    const screen = await render(<WaterIntakeHistoryScreen onBack={jest.fn()} />);
    await fireEvent.press(screen.getAllByLabelText('Edit 250 mL Water entry')[0]);
    await waitFor(() => expect(screen.getAllByText('Edit Water Entry').length).toBeGreaterThan(0));
  });

  it('trash then Delete removes the entry', async () => {
    const screen = await render(<WaterIntakeHistoryScreen onBack={jest.fn()} />);
    await fireEvent.press(screen.getAllByLabelText('Delete 250 mL Water entry')[0]);
    await waitFor(() => expect(screen.getByText('Delete')).toBeTruthy());
    await fireEvent.press(screen.getByText('Delete'));
    expect(mockRemove).toHaveBeenCalledWith('e20', '2026-10-20');
  });
});
