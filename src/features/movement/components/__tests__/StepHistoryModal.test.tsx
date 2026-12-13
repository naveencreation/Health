import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import { StepHistoryModal } from '../StepHistoryModal';
import { StepLogEntry } from '@/types';

jest.mock('react-native-reanimated', () => {
  const ReactNative = require('react-native');
  return {
    __esModule: true,
    default: {
      View: ReactNative.View,
      createAnimatedComponent: (c: any) => c,
    },
    useSharedValue: (value: number) => ({ value }),
    useAnimatedStyle: (factory: () => unknown) => factory(),
    useAnimatedProps: (factory: () => unknown) => factory(),
    FadeIn: { duration: () => ({}) },
    FadeOut: { duration: () => ({}) },
  };
});

jest.mock('@expo/vector-icons', () => ({
  Ionicons: 'Ionicons',
}));

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 44, bottom: 34, left: 0, right: 0 }),
}));

jest.mock('../../screens/StepReportScreen', () => ({
  StepReportScreen: () => null,
}));

describe('StepHistoryModal', () => {
  const createMockEntries = (count: number): StepLogEntry[] => {
    return Array.from({ length: count }, (_, i) => ({
      id: `step_${i + 1}`,
      steps: 500 + i * 100,
      durationMinutes: 5 + i * 2,
      caloriesBurned: 25 + i * 5,
      distanceKm: Number((0.4 + i * 0.1).toFixed(1)),
      loggedAt: '2024-12-22T10:00:00.000Z',
      source: 'manual' as const,
    }));
  };

  const logsFor = (entries: StepLogEntry[], steps = 0) => ({
    '2024-12-22': {
      date: '2024-12-22',
      meals: [],
      waterMl: 0,
      activities: [],
      steps,
      stepEntries: entries,
    },
  });

  test('renders top header with back button, center title and report button', async () => {
    const { getByText, getByLabelText } = await render(
      <StepHistoryModal
        visible={true}
        dateStr="2024-12-22"
        dailyLogs={logsFor(createMockEntries(3), 1800)}
        onClose={jest.fn()}
      />
    );

    expect(getByText('Step history')).toBeTruthy();
    expect(getByLabelText('Back')).toBeTruthy();
    expect(getByLabelText('View Step Report')).toBeTruthy();
  });

  test('identifies derived rows as estimates in full history', async () => {
    const { getByText, getAllByLabelText } = await render(
      <StepHistoryModal
        visible
        dateStr="2024-12-22"
        dailyLogs={logsFor([], 1000)}
        onClose={jest.fn()}
      />
    );
    expect(getByText(/not recorded sessions/)).toBeTruthy();
    expect(getAllByLabelText(/estimated breakdown/).length).toBeGreaterThan(0);
  });

  test('calls onClose when back button is pressed', async () => {
    const handleClose = jest.fn();
    const { getByLabelText } = await render(
      <StepHistoryModal
        visible={true}
        dateStr="2024-12-22"
        dailyLogs={logsFor(createMockEntries(2), 1100)}
        onClose={handleClose}
      />
    );

    fireEvent.press(getByLabelText('Back'));
    expect(handleClose).toHaveBeenCalledTimes(1);
  });

  test('renders all entries directly when count is <= 5', async () => {
    const entries = createMockEntries(4);
    const { getByText, queryByText } = await render(
      <StepHistoryModal
        visible={true}
        dateStr="2024-12-22"
        dailyLogs={logsFor(entries, 2600)}
        onClose={jest.fn()}
      />
    );

    // All 4 step amounts visible
    expect(getByText('500')).toBeTruthy();
    expect(getByText('600')).toBeTruthy();
    expect(getByText('700')).toBeTruthy();
    expect(getByText('800')).toBeTruthy();

    // No expand button rendered
    expect(queryByText(/^Show .* more$/)).toBeNull();

    // Day total in the header and the meta line
    expect(getByText(/2,600/)).toBeTruthy();
    expect(getByText(/4 sessions · 32 min · 130 kcal · 2\.2 km/)).toBeTruthy();
  });

  test('collapses to 5 entries and expands when toggle is pressed when entries > 5', async () => {
    const entries = createMockEntries(8); // 8 items
    const { getByText, queryByText } = await render(
      <StepHistoryModal
        visible={true}
        dateStr="2024-12-22"
        dailyLogs={logsFor(entries, 6800)}
        onClose={jest.fn()}
      />
    );

    // First 5 entries are visible
    expect(getByText('500')).toBeTruthy();
    expect(getByText('900')).toBeTruthy();

    // 6th entry (1,000 steps) should be hidden initially
    expect(queryByText('1,000')).toBeNull();

    // Toggle button should say "Show 3 more"
    const toggleBtn = getByText('Show 3 more');
    expect(toggleBtn).toBeTruthy();

    // Click expand
    fireEvent.press(toggleBtn);

    // Now all entries should be visible
    await waitFor(() => {
      expect(getByText('1,000')).toBeTruthy();
      expect(getByText('1,100')).toBeTruthy();
      expect(getByText('1,200')).toBeTruthy();
      expect(getByText('Show less')).toBeTruthy();
    });

    // Day total still in the header
    expect(getByText(/6,800/)).toBeTruthy();
  });

  test('header day total uses the log steps when it differs from the entry sum', async () => {
    const { getByText, queryByText } = await render(
      <StepHistoryModal
        visible={true}
        dateStr="2024-12-22"
        dailyLogs={logsFor(createMockEntries(2), 5000)}
        onClose={jest.fn()}
      />
    );

    // Entries sum to 1,100 but the day total is 5,000
    expect(getByText(/5,000/)).toBeTruthy();
    expect(queryByText(/1,100/)).toBeNull();
    expect(getByText(/not listed here/)).toBeTruthy();
  });

  test('tapping kebab menu opens Delete popover and deleting asks the owner to remove it', async () => {
    const entries = createMockEntries(2);
    const handleDeleteEntry = jest.fn();

    const { getAllByLabelText, getByText } = await render(
      <StepHistoryModal
        visible={true}
        dateStr="2024-12-22"
        dailyLogs={logsFor(entries, 1100)}
        onClose={jest.fn()}
        onDeleteEntry={handleDeleteEntry}
      />
    );

    const kebabButtons = getAllByLabelText('Delete step session');
    expect(kebabButtons.length).toBe(2);

    // Tap the first kebab button
    fireEvent.press(kebabButtons[0], {
      nativeEvent: { pageY: 250, pageX: 320 },
    });

    // Delete popover option should be visible
    await waitFor(() => {
      expect(getByText('Delete')).toBeTruthy();
    });

    // Tap Delete
    fireEvent.press(getByText('Delete'));

    // onDeleteEntry callback invoked
    expect(handleDeleteEntry).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'step_1' }),
      '2024-12-22'
    );
  });

  test('lists a day that has a total but no entries as derived sessions', async () => {
    const { getAllByLabelText } = await render(
      <StepHistoryModal
        visible={true}
        dateStr="2024-12-22"
        dailyLogs={logsFor([], 3000)}
        onClose={jest.fn()}
      />
    );

    // 3,000 steps are split into four sessions
    expect(getAllByLabelText('Delete step session')).toHaveLength(4);
  });
  test('virtualizes the day list instead of mounting every day', async () => {
    const logs: Record<string, any> = {};
    for (let d = 1; d <= 20; d++) {
      const date = `2024-12-${String(d).padStart(2, '0')}`;
      logs[date] = {
        date,
        meals: [],
        waterMl: 0,
        activities: [],
        steps: 1000,
        stepEntries: createMockEntries(2),
      };
    }
    const { getAllByText } = await render(
      <StepHistoryModal visible dateStr="2024-12-20" dailyLogs={logs} onClose={jest.fn()} />
    );
    const headers = getAllByText(/ steps$/);
    expect(headers.length).toBeGreaterThan(0);
    expect(headers.length).toBeLessThan(20);
  });
});
