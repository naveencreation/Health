import React from 'react';
import { render, fireEvent, act } from '@testing-library/react-native';
import { HeroWeightCard } from '../HeroWeightCard';
import { formatTime12h } from '@/utils/format';
import { Colors } from '@/theme/colors';

const flat = (style: any) => Object.assign({}, ...[style].flat(Infinity).filter(Boolean));

jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('react-native-svg', () => {
  const { View } = require('react-native');
  const make = () => {
    const Mock = (props: any) => <View {...props} />;
    return Mock;
  };
  return {
    __esModule: true,
    default: make(),
    Path: make(),
    Line: make(),
    Circle: make(),
  };
});

let mockGoals: any;
let mockLogs: any;
const mockToday = '2026-10-04';

jest.mock('@/utils/dateUtils', () => ({
  ...jest.requireActual('@/utils/dateUtils'),
  toDateString: (d?: Date) =>
    d ? jest.requireActual('@/utils/dateUtils').toDateString(d) : '2026-10-04',
}));

jest.mock('@/context', () => ({
  useDailyLog: () => ({ selectedDate: '2026-10-04', todayStr: '2026-10-04', dailyLogs: mockLogs }),
  useGoals: () => ({ userGoals: mockGoals }),
}));

const mockFireHaptic = jest.fn();
jest.mock('@/components/motion/haptic', () => ({
  fireHaptic: (...args: unknown[]) => mockFireHaptic(...args),
}));

const entry = (id: string, weightKg: number, loggedAt: string) => ({ id, weightKg, loggedAt });

describe('HeroWeightCard', () => {
  beforeEach(() => {
    mockFireHaptic.mockClear();
    mockGoals = {
      currentWeightKg: 90,
      startWeightKg: 90,
      targetWeightKg: 80,
      weightUnit: 'kg',
      heightCm: 178,
    };
    mockLogs = {
      '2026-10-03': { weightKg: 88, weightEntries: [entry('a', 88, '2026-10-03T08:00:00Z')] },
      [mockToday]: { weightKg: 87, weightEntries: [entry('b', 87, '2026-10-04T08:00:00Z')] },
    };
  });

  test('in progress: pill, number, delta line, journey and status', async () => {
    const { getByText, getAllByText, queryByText } = await render(<HeroWeightCard />);
    expect(getByText('Current weight')).toBeTruthy();
    expect(getAllByText('7.0 kg to go')).toHaveLength(2); // pill and journey status
    expect(getByText('87.0')).toBeTruthy();
    expect(getByText('1.0 kg')).toBeTruthy();
    // The newest weigh-in's time follows its date (formatted in the local zone)
    const time = formatTime12h('2026-10-04T08:00:00Z');
    expect(getByText(` since 3 Oct · weighed 4 Oct, ${time}`)).toBeTruthy();
    expect(getByText('3.0 kg lost')).toBeTruthy();
    expect(getByText('Start 90.0')).toBeTruthy();
    expect(queryByText('Goal reached')).toBeNull();
  });

  const deltaColor = async (start: number, from: number, to: number) => {
    mockGoals = { ...mockGoals, startWeightKg: start, targetWeightKg: start > 75 ? 70 : 80 };
    mockLogs = {
      '2026-10-03': { weightKg: from, weightEntries: [entry('a', from, '2026-10-03T08:00:00Z')] },
      [mockToday]: { weightKg: to, weightEntries: [entry('b', to, '2026-10-04T08:00:00Z')] },
    };
    const screen = await render(<HeroWeightCard />);
    return flat(screen.getByText('1.0 kg').props.style).color;
  };

  test('loss goal, weight dropped: the change reads as toward the goal', async () => {
    expect(await deltaColor(90, 88, 87)).toBe(Colors.weightLoss);
  });

  test('gain goal, weight rose: the change reads as toward the goal', async () => {
    expect(await deltaColor(70, 71, 72)).toBe(Colors.weightLoss);
  });

  test('gain goal, weight dropped: the change reads as away from the goal', async () => {
    expect(await deltaColor(70, 73, 72)).toBe(Colors.weight);
  });

  test('reached: Goal reached pill and past goal text', async () => {
    mockLogs = {
      '2026-10-03': { weightKg: 81, weightEntries: [entry('a', 81, '2026-10-03T08:00:00Z')] },
      [mockToday]: { weightKg: 78.5, weightEntries: [entry('b', 78.5, '2026-10-04T08:00:00Z')] },
    };
    const { getByText, queryByText } = await render(<HeroWeightCard />);
    expect(getByText('Goal reached')).toBeTruthy();
    expect(getByText('1.5 kg past goal')).toBeTruthy();
    expect(queryByText(/to go$/)).toBeNull();
  });

  test('reached exactly reads At your goal', async () => {
    mockLogs = {
      [mockToday]: { weightKg: 80, weightEntries: [entry('b', 80, '2026-10-04T08:00:00Z')] },
    };
    const { getByText } = await render(<HeroWeightCard />);
    expect(getByText('At your goal')).toBeTruthy();
  });

  test('gained journey text', async () => {
    mockGoals = { ...mockGoals, startWeightKg: 70, targetWeightKg: 80 };
    mockLogs = {
      [mockToday]: { weightKg: 72, weightEntries: [entry('b', 72, '2026-10-04T08:00:00Z')] },
    };
    const { getByText } = await render(<HeroWeightCard />);
    expect(getByText('2.0 kg gained')).toBeTruthy();
  });

  test('no change journey text', async () => {
    mockLogs = {
      [mockToday]: { weightKg: 90, weightEntries: [entry('b', 90, '2026-10-04T08:00:00Z')] },
    };
    const { getByText } = await render(<HeroWeightCard />);
    expect(getByText('No change yet')).toBeTruthy();
  });

  test('profile-only line when nothing was logged', async () => {
    mockLogs = {};
    const { getByText } = await render(<HeroWeightCard />);
    expect(getByText('From your profile. Log a weigh-in to track it.')).toBeTruthy();
  });

  test('shows the trend chart with two or more weigh-ins', async () => {
    const { getByLabelText, queryByText } = await render(<HeroWeightCard />);
    expect(getByLabelText('Weight trend, 2 weigh-ins since 3 Oct, now 87.0 kg')).toBeTruthy();
    expect(queryByText('Log another weigh-in to see your trend')).toBeNull();
  });

  test('falls back to a hint with a single weigh-in', async () => {
    mockLogs = {
      [mockToday]: { weightKg: 87, weightEntries: [entry('b', 87, '2026-10-04T08:00:00Z')] },
    };
    const { getByText } = await render(<HeroWeightCard />);
    expect(getByText('Log another weigh-in to see your trend')).toBeTruthy();
  });

  test('goal pill and goal label call onPressGoal', async () => {
    const onPressGoal = jest.fn();
    const { getByLabelText } = await render(<HeroWeightCard onPressGoal={onPressGoal} />);
    await fireEvent.press(getByLabelText('Goal weight 80.0 kg. Edit goal'));
    await fireEvent.press(getByLabelText('Edit goal weight'));
    expect(onPressGoal).toHaveBeenCalledTimes(2);
  });

  test('progress bar exposes its value', async () => {
    const { getByRole } = await render(<HeroWeightCard />);
    expect(getByRole('progressbar').props.accessibilityValue).toEqual({
      min: 0,
      max: 100,
      now: 30,
    });
  });

  test('Log weigh-in calls onOpenUpdateModal', async () => {
    const onOpen = jest.fn();
    const { getByLabelText } = await render(<HeroWeightCard onOpenUpdateModal={onOpen} />);
    await fireEvent.press(getByLabelText('Log weigh-in'));
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  test('reaching the goal after mount fires success once; starting at the goal does not', async () => {
    jest.useFakeTimers();
    const screen = await render(<HeroWeightCard />);
    expect(mockFireHaptic).not.toHaveBeenCalledWith('success');

    mockLogs = {
      [mockToday]: { weightKg: 79, weightEntries: [entry('c', 79, '2026-10-04T09:00:00Z')] },
    };
    await screen.rerender(<HeroWeightCard />);
    expect(screen.getByText('Goal reached')).toBeTruthy();
    // The celebration waits for the weigh-in sheet to be gone
    expect(mockFireHaptic).not.toHaveBeenCalledWith('success');
    await act(async () => {
      jest.advanceTimersByTime(500);
    });
    expect(mockFireHaptic.mock.calls.filter(c => c[0] === 'success')).toHaveLength(1);
    jest.useRealTimers();

    mockFireHaptic.mockClear();
    await render(<HeroWeightCard />);
    expect(mockFireHaptic).not.toHaveBeenCalledWith('success');
  });

  test('holdCelebration keeps the burst back until the sheet is gone', async () => {
    jest.useFakeTimers();
    const screen = await render(<HeroWeightCard holdCelebration />);
    mockLogs = {
      [mockToday]: { weightKg: 79, weightEntries: [entry('c', 79, '2026-10-04T09:00:00Z')] },
    };
    await screen.rerender(<HeroWeightCard holdCelebration />);
    await act(async () => {
      jest.advanceTimersByTime(1000);
    });
    expect(mockFireHaptic).not.toHaveBeenCalledWith('success');
    await screen.rerender(<HeroWeightCard holdCelebration={false} />);
    await act(async () => {
      jest.advanceTimersByTime(500);
    });
    expect(mockFireHaptic.mock.calls.filter(c => c[0] === 'success')).toHaveLength(1);
    jest.useRealTimers();
  });
});
