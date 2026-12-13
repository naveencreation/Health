import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { WeightHistoryCard } from '../WeightHistoryCard';

jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

let mockLogs: Record<string, unknown> = {};
jest.mock('@/context', () => ({
  useDailyLog: () => ({ dailyLogs: mockLogs }),
  useGoals: () => ({ userGoals: { weightUnit: 'kg', startWeightKg: 80 } }),
}));

const entryLog = (n: number, kg: number) => ({
  weightKg: kg,
  weightEntries: [{ id: `e${n}`, weightKg: kg, loggedAt: `2020-01-0${n}T08:00:00` }],
});

describe('WeightHistoryCard', () => {
  beforeEach(() => {
    mockLogs = {
      '2020-01-01': entryLog(1, 80),
      '2020-01-02': entryLog(2, 79.5),
      '2020-01-03': entryLog(3, 79),
    };
  });

  it('shows the latest weight and count under the title', async () => {
    const screen = await render(<WeightHistoryCard onViewAll={jest.fn()} />);
    expect(screen.getByText('79.0 kg now · 3 weigh-ins')).toBeTruthy();
    expect(screen.getByText('View all')).toBeTruthy();
    expect(screen.getByText('First weigh-in')).toBeTruthy();
  });

  it('uses the singular for one weigh-in', async () => {
    mockLogs = { '2020-01-01': entryLog(1, 80) };
    const screen = await render(<WeightHistoryCard onViewAll={jest.fn()} />);
    expect(screen.getByText('80.0 kg now · 1 weigh-in')).toBeTruthy();
  });

  it('tapping a row edits that entry', async () => {
    const onEditEntry = jest.fn();
    const screen = await render(<WeightHistoryCard onEditEntry={onEditEntry} />);
    await fireEvent.press(screen.getByLabelText('Edit 79.5 kg weigh-in from Jan 2'));
    expect(onEditEntry).toHaveBeenCalledWith(expect.objectContaining({ id: 'e2' }));
  });

  it('the trash button deletes through the caller', async () => {
    const onDeleteEntry = jest.fn();
    const screen = await render(<WeightHistoryCard onDeleteEntry={onDeleteEntry} />);
    await fireEvent.press(screen.getByLabelText('Delete 79.0 kg weigh-in from Jan 3'));
    expect(onDeleteEntry).toHaveBeenCalledWith(expect.objectContaining({ id: 'e3' }));
  });

  it('previews four rows and offers the rest', async () => {
    mockLogs = {};
    for (let i = 1; i <= 7; i++) mockLogs[`2020-01-0${i}`] = entryLog(i, 80 - i);
    const onViewAll = jest.fn();
    const screen = await render(<WeightHistoryCard onViewAll={onViewAll} />);
    expect(screen.getAllByLabelText(/^Edit /)).toHaveLength(4);
    await fireEvent.press(screen.getByLabelText('View all 7 records'));
    expect(onViewAll).toHaveBeenCalled();
  });

  it('shows the empty state without a subtitle', async () => {
    mockLogs = {};
    const screen = await render(<WeightHistoryCard onViewAll={jest.fn()} />);
    expect(screen.getByText('Weekly weigh-ins build habits')).toBeTruthy();
    expect(screen.queryByText(/weigh-ins$/)).toBeNull();
  });
});
