import React from 'react';
import { fireEvent, render, within } from '@testing-library/react-native';
import { dateKey } from '@/utils/dateUtils';
import { WorkoutSession } from '../../types/training.types';
import { WorkoutHistoryScreen } from '../WorkoutHistoryScreen';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 44, bottom: 34, left: 0, right: 0 }),
  SafeAreaProvider: ({ children }: any) => children,
  SafeAreaView: ({ children }: any) => children,
}));
jest.mock('@expo/vector-icons', () => ({
  Ionicons: () => null,
}));

jest.mock('@/context', () => ({
  useGoals: () => ({ userGoals: { weightUnit: 'kg' } }),
}));

const mockStart = jest.fn();
jest.mock('@/components/motion/useReducedMotionPref', () => ({ useReducedMotionPref: () => true }));

jest.mock('../../hooks/useStartWorkout', () => ({
  useOptionalStartWorkout: () => ({ start: mockStart }),
}));

let mockSessions: WorkoutSession[] = [];

jest.mock('../../hooks/useTraining', () => ({
  useTraining: () => ({
    sessions: mockSessions,
  }),
}));

// Fixed clock so the calendar month and "today" are stable
const now = new Date(2026, 11, 20, 12, 0, 0);
const DAY_10 = dateKey(now.getFullYear(), now.getMonth(), 10);
const DAY_15 = dateKey(now.getFullYear(), now.getMonth(), 15);
const DAY_20 = dateKey(now.getFullYear(), now.getMonth(), 20);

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
  afterEach(() => jest.restoreAllMocks());

  beforeEach(() => {
    jest.spyOn(Date, 'now').mockReturnValue(now.getTime());
    mockStart.mockClear();
    mockSessions = [
      makeSession('s_old', DAY_10, 'Leg Day', {
        prCount: 2,
        completedSets: 6,
        exercises: ['A', 'B', 'C', 'D', 'E'].map((n, i) => ({
          uid: `u${i}`,
          exerciseId: `ex${i}`,
          name: `Move ${n}`,
          primaryMuscle: 'quads',
          exerciseType: 'weight_reps',
          restSec: 90,
          sets: [{ id: `s${i}`, kind: 'N', weightKg: 80, reps: 5, done: true }],
        })) as any,
      }),
      makeSession('s_new', DAY_15, 'Upper Push', { backdated: true }),
      makeSession('s_del', DAY_20, 'Deleted Workout', { deleted: true }),
    ];
  });

  it('lists the month newest-first with workout cards, hides deleted, and opens session detail', async () => {
    const onSelectSession = jest.fn();
    const { getByTestId, getByText, getByLabelText, queryByText } = await render(
      <WorkoutHistoryScreen onBack={jest.fn()} onSelectSession={onSelectSession} />
    );
    expect(getByTestId('month-calendar')).toBeTruthy();
    expect(getByText('Upper Push')).toBeTruthy();
    expect(getByText('Leg Day')).toBeTruthy();
    expect(getByText('2 WORKOUTS')).toBeTruthy();
    expect(getByLabelText(/Leg Day, .*2 personal records/)).toBeTruthy();
    expect(queryByText('Deleted Workout')).toBeNull();
    // Up to four lines per card, then "+N more", with the top set
    expect(getByText('Move A')).toBeTruthy();
    expect(queryByText('Move E')).toBeNull();
    expect(getByText('+1 more')).toBeTruthy();
    await fireEvent.press(getByTestId('history-item-s_new'));
    expect(onSelectSession).toHaveBeenCalledWith('s_new');
  });

  it('shows month totals', async () => {
    const { getByTestId } = await render(
      <WorkoutHistoryScreen onBack={jest.fn()} onSelectSession={jest.fn()} />
    );
    const stats = within(getByTestId('history-month-stats'));
    expect(stats.getByText('WORKOUTS')).toBeTruthy();
    expect(stats.getByText('16')).toBeTruthy(); // sets: 6 + 10
    expect(stats.getByText('1h 30')).toBeTruthy(); // 2 x 45 min
    expect(stats.getByText('4,800 kg')).toBeTruthy();
  });

  it('opens the day sheet for a past day, with a rest-day state and a backdated log action', async () => {
    const onSelectSession = jest.fn();
    const { getByTestId, getByText } = await render(
      <WorkoutHistoryScreen onBack={jest.fn()} onSelectSession={onSelectSession} />
    );
    await fireEvent.press(getByTestId(`calendar-day-${DAY_10}`));
    expect(getByText('Tap an exercise to fix its sets.')).toBeTruthy();
    await fireEvent.press(getByTestId('day-open-s_old'));
    expect(onSelectSession).toHaveBeenCalledWith('s_old');

    await fireEvent.press(
      getByTestId(`calendar-day-${dateKey(now.getFullYear(), now.getMonth(), 1)}`)
    );
    expect(getByText('Rest day, nothing logged.')).toBeTruthy();
    await fireEvent.press(getByTestId('history-day-log'));
    expect(mockStart).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: 'backdated',
        dateStr: dateKey(now.getFullYear(), now.getMonth(), 1),
      })
    );
  });

  it('keeps future days inert and disables Next on the current month', async () => {
    const { getByTestId } = await render(
      <WorkoutHistoryScreen onBack={jest.fn()} onSelectSession={jest.fn()} />
    );
    expect(getByTestId('calendar-next').props.accessibilityState.disabled).toBe(true);
    const future = dateKey(now.getFullYear(), now.getMonth(), 31);
    expect(() => getByTestId(`calendar-day-${future}`)).toThrow();
  });

  it('moves between months with the arrows and shows the empty month copy', async () => {
    const { getByTestId, getByText } = await render(
      <WorkoutHistoryScreen onBack={jest.fn()} onSelectSession={jest.fn()} />
    );
    await fireEvent.press(getByTestId('calendar-prev'));
    expect(getByText('No workouts this month')).toBeTruthy();
    await fireEvent.press(getByTestId('calendar-next'));
    expect(getByText('Leg Day')).toBeTruthy();
  });

  it('shows the first-run empty state and starts a workout from it', async () => {
    mockSessions = [];
    const { getByText } = await render(
      <WorkoutHistoryScreen onBack={jest.fn()} onSelectSession={jest.fn()} />
    );
    expect(getByText('No workouts yet')).toBeTruthy();
    await fireEvent.press(getByText('Start a workout'));
    expect(mockStart).toHaveBeenCalledWith({ kind: 'empty' });
  });

  it('gives calendar month buttons descriptive labels', async () => {
    const { getByTestId } = await render(
      <WorkoutHistoryScreen onBack={jest.fn()} onSelectSession={jest.fn()} />
    );
    expect(getByTestId('calendar-prev').props.accessibilityLabel).toMatch(/^Previous month, /);
    expect(getByTestId('calendar-next').props.accessibilityLabel).toMatch(/^Next month, /);
  });
});
