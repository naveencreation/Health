import React from 'react';
import { StyleSheet } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ActiveWorkoutPill } from '../ActiveWorkoutPill';
import { BASE_BAR_HEIGHT } from '@/components/navigation/BottomNavBar';

jest.mock('@expo/vector-icons', () => ({
  Ionicons: () => null,
}));

const mockExpand = jest.fn();
let mockDraft: any = null;
let mockIsExpanded = false;

jest.mock('../../hooks/useTrainingSession', () => ({
  useTrainingSession: () => ({
    draft: mockDraft,
    isExpanded: mockIsExpanded,
    expand: mockExpand,
    getElapsedSec: () => 1930,
    onRestExpired: jest.fn(),
  }),
}));

const metrics = (bottom: number) => ({
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom },
});

const renderPill = (ui: React.ReactElement, bottom = 0) =>
  render(<SafeAreaProvider initialMetrics={metrics(bottom)}>{ui}</SafeAreaProvider>);

const draft = (over: Record<string, unknown> = {}) => ({
  id: 'd1',
  name: 'Upper A',
  paused: false,
  activeExerciseIndex: 0,
  exercises: [{ uid: 'e1', name: 'Bench Press' }],
  restEndsAtMs: null,
  ...over,
});

describe('ActiveWorkoutPill', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockDraft = null;
    mockIsExpanded = false;
  });

  it('returns null when there is no active draft or when expanded or hidden', async () => {
    const { queryByTestId, rerender } = await renderPill(<ActiveWorkoutPill />);
    expect(queryByTestId('active-workout-pill')).toBeNull();

    mockDraft = draft();
    mockIsExpanded = true;
    await rerender(
      <SafeAreaProvider initialMetrics={metrics(0)}>
        <ActiveWorkoutPill />
      </SafeAreaProvider>
    );
    expect(queryByTestId('active-workout-pill')).toBeNull();

    mockIsExpanded = false;
    await rerender(
      <SafeAreaProvider initialMetrics={metrics(0)}>
        <ActiveWorkoutPill hidden />
      </SafeAreaProvider>
    );
    expect(queryByTestId('active-workout-pill')).toBeNull();
  });

  it('shows the session name and elapsed clock, and expands on press', async () => {
    mockDraft = draft();
    const { getByText, getByTestId, queryByTestId } = await renderPill(<ActiveWorkoutPill />);
    expect(getByText('Upper A')).toBeTruthy();
    expect(getByTestId('pill-elapsed').props.children).toBe('32:10');
    expect(queryByTestId('pill-rest')).toBeNull();

    await fireEvent.press(getByTestId('active-workout-pill'));
    expect(mockExpand).toHaveBeenCalledTimes(1);
  });

  it('adds the rest countdown when a rest is running', async () => {
    mockDraft = draft({ restEndsAtMs: Date.now() + 45_000, restDurationSec: 60 });
    const { getByTestId } = await renderPill(<ActiveWorkoutPill />);
    expect(JSON.stringify(getByTestId('pill-rest').props.children)).toMatch(/0:4[45]/);
  });

  it('sits above the nav bar plus the bottom inset, never at a fixed offset', async () => {
    mockDraft = draft();
    const flat = async (bottom: number) => {
      const { getByTestId, unmount } = await renderPill(<ActiveWorkoutPill />, bottom);
      const style = StyleSheet.flatten(getByTestId('active-workout-pill-container').props.style);
      await unmount();
      return style.bottom;
    };
    expect(await flat(0)).toBe(BASE_BAR_HEIGHT + 8);
    expect(await flat(34)).toBe(BASE_BAR_HEIGHT + 34 + 8);
  });
});
