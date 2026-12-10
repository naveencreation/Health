import mockAsyncStorage from '@react-native-async-storage/async-storage/jest/async-storage-mock';
jest.mock('@react-native-async-storage/async-storage', () => mockAsyncStorage);

import React from 'react';
import { Platform } from 'react-native';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import { StepTrackerScreen } from '../StepTrackerScreen';
import * as health from '@/features/health';

jest.mock('react-native-reanimated', () => {
  const ReactNative = require('react-native');
  return {
    __esModule: true,
    default: {
      View: ReactNative.View,
      ScrollView: ReactNative.ScrollView,
      createAnimatedComponent: (c: any) => c,
    },
    useSharedValue: (value: number) => ({ value }),
    useAnimatedStyle: (factory: () => unknown) => factory(),
    useAnimatedProps: (factory: () => unknown) => factory(),
    withSequence: (...args: any[]) => args[0],
    withTiming: (value: number) => value,
    withSpring: (value: number) => value,
  };
});

jest.mock('@expo/vector-icons', () => ({
  Ionicons: 'Ionicons',
}));

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn().mockResolvedValue(undefined),
  ImpactFeedbackStyle: { Light: 'light' },
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 44, bottom: 34, left: 0, right: 0 }),
}));

const mockAddSteps = jest.fn();
let mockLogSteps = 5200;
const mockBatchUpdateDailySteps = jest.fn((updates: { dateStr: string; steps: number }[]) => {
  // Like the real reducer: the synced total lands in the day's log
  const today = updates.find(u => u.dateStr === mockTodayStr);
  if (today) mockLogSteps = today.steps;
});
const mockTodayStr = (() => {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${dd}`;
})();

jest.mock('@/context', () => ({
  useDailyLog: () => ({
    selectedDate: mockTodayStr,
    todayStr: mockTodayStr,
    currentLog: { steps: mockLogSteps },
    dailyLogs: {
      [mockTodayStr]: { steps: mockLogSteps },
    },
    addSteps: mockAddSteps,
    batchUpdateDailySteps: mockBatchUpdateDailySteps,
  }),
  useGoals: () => ({
    userGoals: { stepGoal: 10000 },
  }),
}));

jest.mock('@/components/dashboard/TopDateStrip', () => ({
  TopDateStrip: () => {
    const React = require('react');
    const { Text } = require('react-native');
    return <Text testID="top-date-strip">TopDateStrip</Text>;
  },
}));

// Covered by its own test; this file's Reanimated mock has no Easing
jest.mock('../../components/MovementTrackerCard', () => ({ MovementTrackerCard: () => null }));

jest.mock('@/features/health', () => ({
  openHealthSettings: jest.fn(),
  syncSteps: jest.fn(),
  syncStepsForDay: jest
    .fn()
    .mockResolvedValue({ status: 'synced', todaySteps: 0, backfilledDays: 0 }),
}));

describe('StepTrackerScreen', () => {
  const syncSteps = health.syncSteps as jest.Mock;

  // What the real sync does on success: hands the totals to applyUpdates, then reports
  const syncedWith = (today: number, backfilledDays = 0) =>
    jest.fn(async (_mode: string, target: { applyUpdates: (u: unknown[]) => void }) => {
      target.applyUpdates([{ dateStr: mockTodayStr, steps: today }]);
      return { status: 'synced', todaySteps: today, backfilledDays };
    });

  const originalOS = Platform.OS;
  afterAll(() => {
    Platform.OS = originalOS;
  });

  beforeEach(() => {
    jest.clearAllMocks();
    Platform.OS = 'android';
    mockLogSteps = 5200;
    // Opening the screen resumes quietly: no permission, nothing happens
    syncSteps.mockResolvedValue({ status: 'no_permission' });
  });

  test('renders header title, top date strip, and redesigned hero card with 4 micro-metrics', async () => {
    const mockBack = jest.fn();
    const { getByText, getAllByText, getByLabelText } = await render(
      <StepTrackerScreen onBack={mockBack} />
    );

    expect(getByText('Step Tracker')).toBeTruthy();
    expect(getByLabelText('Go back')).toBeTruthy();
    expect(getByText('TopDateStrip')).toBeTruthy();
    expect(getByText('DAILY STEP GOAL')).toBeTruthy();
    expect(getAllByText('5,200').length).toBe(1); // In the gauge; not repeated below it
    expect(getByText('/10,000 steps')).toBeTruthy();
    expect(getByText('52% of goal')).toBeTruthy();

    // 3 micro-metric columns
    expect(getByText('TIME')).toBeTruthy();
    expect(getByText('CALORIES')).toBeTruthy();
    expect(getByText('DISTANCE')).toBeTruthy();
  });

  test('calls onBack when back button is pressed', async () => {
    const mockBack = jest.fn();
    const { getByLabelText } = await render(<StepTrackerScreen onBack={mockBack} />);

    fireEvent.press(getByLabelText('Go back'));
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  test('Connect runs the connect sync and shows the synced steps', async () => {
    syncSteps.mockImplementation(
      async (mode: string, target: { applyUpdates: (u: unknown[]) => void }) => {
        if (mode === 'resume') return { status: 'no_permission' };
        return syncedWith(7842)(mode, target);
      }
    );

    const { getByLabelText, findAllByText, findByText } = await render(
      <StepTrackerScreen onBack={jest.fn()} />
    );

    fireEvent.press(getByLabelText('Connect Health Connect'));

    expect((await findAllByText('7,842')).length).toBeGreaterThanOrEqual(1);
    expect(await findByText('✓ 7,842 steps')).toBeTruthy();
    expect(syncSteps).toHaveBeenCalledWith('connect', expect.any(Object));
    expect(mockBatchUpdateDailySteps).toHaveBeenCalled();
  });

  test('reports the backfilled days after connecting', async () => {
    syncSteps.mockImplementation(
      async (mode: string, target: { applyUpdates: (u: unknown[]) => void }) => {
        if (mode === 'resume') return { status: 'no_permission' };
        return syncedWith(8000, 2)(mode, target);
      }
    );

    const { getByLabelText, findByText } = await render(<StepTrackerScreen onBack={jest.fn()} />);
    fireEvent.press(getByLabelText('Connect Health Connect'));

    expect(await findByText('✓ 8,000 steps')).toBeTruthy();
    expect(syncSteps).toHaveBeenCalledTimes(2);
  });

  test('shows why a connect failed', async () => {
    syncSteps.mockImplementation(async (mode: string) =>
      mode === 'resume' ? { status: 'no_permission' } : { status: 'unavailable' }
    );

    const { getByLabelText, findByText } = await render(<StepTrackerScreen onBack={jest.fn()} />);
    fireEvent.press(getByLabelText('Connect Health Connect'));

    expect(await findByText('Health Connect is not available on this device.')).toBeTruthy();
  });

  test('stays silent on open when Health Connect is unsupported, but says so on connect', async () => {
    syncSteps.mockResolvedValue({ status: 'unsupported' });

    const { getByLabelText, findByText, queryByText } = await render(
      <StepTrackerScreen onBack={jest.fn()} />
    );
    await waitFor(() => expect(syncSteps).toHaveBeenCalledWith('resume', expect.any(Object)));
    expect(queryByText('Health Connect is only supported on Android devices.')).toBeNull();

    fireEvent.press(getByLabelText('Connect Health Connect'));
    expect(await findByText('Health Connect is only supported on Android devices.')).toBeTruthy();
  });

  test('the settings gear opens the step goal editor, with Health Connect on Android', async () => {
    const { getByLabelText, getByText } = await render(<StepTrackerScreen onBack={jest.fn()} />);

    await fireEvent.press(getByLabelText('Step settings'));
    expect(getByText('Step Settings')).toBeTruthy();
    expect(getByText('Save Step Goal')).toBeTruthy();
    expect(getByLabelText('Health Connect settings')).toBeTruthy();
  });

  test('off Android the gear still works but Health Connect is not offered', async () => {
    Platform.OS = 'ios';
    const { getByLabelText, queryByLabelText } = await render(
      <StepTrackerScreen onBack={jest.fn()} />
    );

    expect(queryByLabelText('Connect Health Connect')).toBeNull();
    await fireEvent.press(getByLabelText('Step settings'));
    expect(getByLabelText('Save daily step goal')).toBeTruthy();
    expect(queryByLabelText('Health Connect settings')).toBeNull();
  });
});
