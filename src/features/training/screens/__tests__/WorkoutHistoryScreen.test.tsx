import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { dateKey } from '@/utils/dateUtils';
import { WorkoutSession } from '../../types/training.types';
import { WorkoutHistoryScreen } from '../WorkoutHistoryScreen';

jest.mock('@expo/vector-icons', () => ({
  Ionicons: () => null,
}));

jest.mock('@/context', () => ({
  useGoals: () => ({ userGoals: { weightUnit: 'kg' } }),
}));

const mockStart = jest.fn();
jest.mock('../../hooks/useStartWorkout', () => ({
  useOptionalStartWorkout: () => ({ start: mockStart }),
}));

let mockSessions: WorkoutSession[] = [];

jest.mock('../../hooks/useTraining', () => ({
  useTraining: () => ({
    sessions: mockSessions,
  }),
}));

const now = new Date();
const DAY_10 = dateKey(now.getFullYear(), now.getMonth(), 10);
const DAY_15 = dateKey(now.getFullYear(), now.getMonth(), 15);
const DAY_20 = dateKey(now.getFullYear(), now.getMonth(), 20);
const localDay = (d: Date) => dateKey(d.getFullYear(), d.getMonth(), d.getDate());

const makeSession = (
  id: string,
  date: string,
  name: string,
  overrides: Partial<WorkoutSession> = {}
): WorkoutSession => ({
  id,
  date,
  name,
  startedAt: `${date}T10:00:00.000Z`,
  endedAt: `${date}T10:45:00.000Z`,
  durationSec: 2700,
  exercises: [],
  totalVolumeKg: 2400,
  completedSets: 10,
  estimatedGrossKcal: 260,
  estimatedNetKcal: 210,
  overlapStepsKcal: 0,
  countedKcal: 210,
  prCount: 0,
  updatedAt: `${date}T10:45:00.000Z`,
  ...overrides,
});

describe('WorkoutHistoryScreen & MonthCalendar', () => {
  beforeEach(() => {
    mockSessions = [
      makeSession('s_old', DAY_10, 'Leg Day', { prCount: 2 }),
      makeSession('s_new', DAY_15, 'Upper Push', { backdated: true }),
      makeSession('s_del', DAY_20, 'Deleted Workout', { deleted: true }),
    ];
  });

  it('renders active sessions sorted newest-first, supports MonthCalendar filtering, and opens session detail', async () => {
    const onSelectSession = jest.fn();
    const { getByTestId, getByText, getByLabelText, queryByText } = await render(
      <WorkoutHistoryScreen onBack={jest.fn()} onSelectSession={onSelectSession} />
    );

    expect(getByTestId('month-calendar')).toBeTruthy();
    expect(getByText('Upper Push')).toBeTruthy();
    expect(getByText('Leg Day')).toBeTruthy();
    expect(getByLabelText(/Leg Day, .*2 personal records/)).toBeTruthy();
    expect(queryByText('Deleted Workout')).toBeNull();

    // Tap day 10 on MonthCalendar to filter to Leg Day
    await fireEvent.press(getByText('10'));
    expect(getByText(/^Workouts on /)).toBeTruthy();
    expect(getByText('Leg Day')).toBeTruthy();
    expect(queryByText('Upper Push')).toBeNull();

    // Clear filter via Show all
    await fireEvent.press(getByText('Show all'));
    expect(getByText('Upper Push')).toBeTruthy();

    await fireEvent.press(getByTestId('history-item-s_new'));
    expect(onSelectSession).toHaveBeenCalledWith('s_new');
  });

  it('shows calm empty states for empty history and non-workout calendar dates', async () => {
    const { getByText } = await render(
      <WorkoutHistoryScreen onBack={jest.fn()} onSelectSession={jest.fn()} />
    );

    await fireEvent.press(getByText('12'));
    expect(getByText('No workouts on this day')).toBeTruthy();

    mockSessions = [];
    const emptyScreen = await render(
      <WorkoutHistoryScreen onBack={jest.fn()} onSelectSession={jest.fn()} />
    );
    expect(emptyScreen.getByText('No workouts yet')).toBeTruthy();
    await fireEvent.press(emptyScreen.getByText('Start a workout'));
    expect(mockStart).toHaveBeenCalledWith({ kind: 'empty' });
  });

  it('groups rows by week with a This week / Last week header and week totals', async () => {
    const today = new Date();
    const lastWeek = new Date(today.getTime() - 7 * 86400000);
    const monthsAgo = new Date(today.getFullYear(), today.getMonth() - 2, 14, 10);
    mockSessions = [
      makeSession('w_now', localDay(today), 'Now Session', {
        startedAt: today.toISOString(),
        totalVolumeKg: 4000,
      }),
      makeSession('w_prev', localDay(lastWeek), 'Prev Session', {
        startedAt: lastWeek.toISOString(),
        totalVolumeKg: 2500,
      }),
      makeSession('w_old', localDay(monthsAgo), 'Old Session', {
        startedAt: monthsAgo.toISOString(),
        totalVolumeKg: 1000,
      }),
    ];
    const { getByText, getAllByRole } = await render(
      <WorkoutHistoryScreen onBack={jest.fn()} onSelectSession={jest.fn()} />
    );
    expect(getByText('This week')).toBeTruthy();
    expect(getByText('Last week')).toBeTruthy();
    expect(getByText('1 workout · 4,000 kg')).toBeTruthy();
    expect(getByText('1 workout · 2,500 kg')).toBeTruthy();
    expect(
      getByText(/^\d{1,2}(\s[A-Z][a-z]{2})?–\d{1,2} [A-Z][a-z]{2}|^\d{1,2} [A-Z][a-z]{2} – /)
    ).toBeTruthy();
    const rows = getAllByRole('button').filter(b =>
      /Session,/.test(String(b.props.accessibilityLabel))
    );
    expect(rows).toHaveLength(3);
  });

  it('gives calendar month buttons descriptive labels', async () => {
    const { getByTestId } = await render(
      <WorkoutHistoryScreen onBack={jest.fn()} onSelectSession={jest.fn()} />
    );
    expect(getByTestId('calendar-prev').props.accessibilityLabel).toMatch(/^Previous month, /);
    expect(getByTestId('calendar-next').props.accessibilityLabel).toMatch(/^Next month, /);
  });
});
