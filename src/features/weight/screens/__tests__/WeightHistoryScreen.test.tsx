import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import { WeightHistoryScreen } from '../WeightHistoryScreen';

jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('../../modals/LogWeightModal', () => {
  const { Text } = require('react-native');
  return { LogWeightModal: () => <Text>LogWeightModal open</Text> };
});

const mockDelete = jest.fn();
let mockLogs: Record<string, unknown> = {};
jest.mock('@/context', () => ({
  useDailyLog: () => ({
    dailyLogs: mockLogs,
    logWeight: jest.fn(),
    deleteWeightEntry: mockDelete,
  }),
  useGoals: () => ({ userGoals: { weightUnit: 'kg', startWeightKg: 90 } }),
}));

// 24 monthly weigh-ins: 2018-01 .. 2019-12
const buildLogs = (months: number) => {
  const logs: Record<string, unknown> = {};
  for (let i = 0; i < months; i++) {
    const date = `${2018 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}-10`;
    const kg = 100 - i / 2;
    logs[date] = {
      weightKg: kg,
      weightEntries: [{ id: `e${i}`, weightKg: kg, loggedAt: `${date}T08:00:00` }],
    };
  }
  return logs;
};

describe('WeightHistoryScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockLogs = buildLogs(24);
  });

  it('shows the title and a month header with its change and latest weight', async () => {
    const screen = await render(
      <WeightHistoryScreen onBack={jest.fn()} onOpenReport={jest.fn()} />
    );
    expect(screen.getByText('Weight history')).toBeTruthy();
    expect(screen.getByText('December 2019')).toBeTruthy();
    expect(screen.getAllByText('−0.5 kg').length).toBeGreaterThan(0);
    expect(screen.getAllByText('1 weigh-in · latest 88.5 kg').length).toBeGreaterThan(0);
  });

  it('shows no month change for a month holding only the first weigh-in', async () => {
    mockLogs = buildLogs(2); // Jan 2018 (first ever, 100 kg) and Feb 2018 (99.5 kg)
    const screen = await render(
      <WeightHistoryScreen onBack={jest.fn()} onOpenReport={jest.fn()} />
    );
    expect(screen.getByText('January 2018')).toBeTruthy();
    // Feb's change appears in its header and on its row; January adds no header change
    expect(screen.getAllByText('−0.5 kg')).toHaveLength(2);
    expect(screen.queryByText(/^[+−±-]?\s?0\.0 kg$/)).toBeNull();
  });

  it('virtualizes the day list', async () => {
    const screen = await render(
      <WeightHistoryScreen onBack={jest.fn()} onOpenReport={jest.fn()} />
    );
    const rows = screen.getAllByLabelText(/^Edit /);
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.length).toBeLessThan(24);
  });

  it('tapping a row opens the edit flow', async () => {
    const screen = await render(
      <WeightHistoryScreen onBack={jest.fn()} onOpenReport={jest.fn()} />
    );
    expect(screen.queryByText('LogWeightModal open')).toBeNull();
    await fireEvent.press(screen.getAllByLabelText(/^Edit /)[0]);
    await waitFor(() => expect(screen.getByText('LogWeightModal open')).toBeTruthy());
  });

  it('trash then Delete removes the entry and offers undo', async () => {
    const screen = await render(
      <WeightHistoryScreen onBack={jest.fn()} onOpenReport={jest.fn()} />
    );
    await fireEvent.press(screen.getAllByLabelText(/^Delete /)[0]);
    await waitFor(() => expect(screen.getByLabelText('Delete weigh-in')).toBeTruthy());
    await fireEvent.press(screen.getByLabelText('Delete weigh-in'));
    expect(mockDelete).toHaveBeenCalledWith('e23', '2019-12-10');
    expect(screen.getByLabelText('Undo weight deletion')).toBeTruthy();
  });

  it('shows the empty state with an add action', async () => {
    mockLogs = {};
    const screen = await render(
      <WeightHistoryScreen onBack={jest.fn()} onOpenReport={jest.fn()} />
    );
    expect(screen.getByText('No weight logs found')).toBeTruthy();
  });
});
