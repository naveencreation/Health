import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { TodayMetricGrid } from '../TodayMetricGrid';

let mockHeightCm: number | undefined = 175;
let mockSelectedDate = '2026-12-10';
let mockStepEntries: unknown[] | undefined;
let mockTrend: { date: string; kg: number }[] = [];
const mockAddWater = jest.fn();
const mockHapticLight = jest.fn();

jest.mock('@expo/vector-icons', () => ({ Ionicons: 'Ionicons' }));
jest.mock('react-native-svg', () => {
  const R = require('react');
  const mk = (name: string) => (props: any) => R.createElement(name, props, props.children);
  return {
    __esModule: true,
    default: mk('Svg'),
    Svg: mk('Svg'),
    Circle: mk('Circle'),
    ClipPath: mk('ClipPath'),
    Defs: mk('Defs'),
    G: mk('G'),
    Path: mk('Path'),
    Rect: mk('Rect'),
  };
});
jest.mock('@/utils/haptics', () => ({
  haptics: { impactLight: (...a: unknown[]) => mockHapticLight(...a) },
}));
jest.mock('@/context', () => ({
  useDailyLog: () => ({
    selectedDate: mockSelectedDate,
    todayStr: '2026-12-10',
    currentLog: undefined,
    dailyLogs: { [mockSelectedDate]: { date: mockSelectedDate, stepEntries: mockStepEntries } },
  }),
}));
jest.mock('../../common/AnimatedProgressBar', () => ({ AnimatedProgressBar: () => null }));
jest.mock('@/features/hydration/hooks/useHydration', () => ({
  useHydration: () => ({
    currentWaterMl: 1250,
    targetWaterMl: 2500,
    percentage: 50,
    addWater: mockAddWater,
  }),
}));
jest.mock('@/features/weight/hooks/useWeight', () => ({
  useWeight: () => ({
    unit: 'kg',
    displayCurrentWeight: '72.4',
    displayTargetWeight: '68.0',
    deltaKg: -0.3,
    hasDelta: true,
    deltaSinceLabel: 'since 30 Sep',
    weighInCount: 3,
    isLoss: true,
    isGain: false,
    progressPercent: 40,
    lastWeighInLabel: '1 Oct',
    trendPoints: mockTrend,
    bmi: mockHeightCm ? 23.6 : null,
    bmiCategory: mockHeightCm ? { name: 'Normal', color: '#22C55E' } : null,
  }),
}));
jest.mock('@/features/movement/hooks/useMovement', () => ({
  useMovement: () => ({
    steps: 4836,
    stepGoal: 10000,
    barPercent: 48,
    actualStepPercent: 48,
    distanceKm: '3.7',
    stepBurnKcal: 193.44,
  }),
}));

const handlers = () => ({
  onOpenWater: jest.fn(),
  onOpenWeight: jest.fn(),
  onOpenBmi: jest.fn(),
  onOpenSteps: jest.fn(),
  onEditGoal: jest.fn(),
});

describe('TodayMetricGrid', () => {
  beforeEach(() => {
    mockHeightCm = 175;
    mockSelectedDate = '2026-12-10';
    mockStepEntries = undefined;
    mockTrend = [];
    jest.clearAllMocks();
  });

  it('shows each metric and opens its tracker', async () => {
    const h = handlers();
    const { getByText, getByTestId } = await render(<TodayMetricGrid {...h} />);

    expect(getByText('Body & activity')).toBeTruthy();
    expect(getByText('of 2,500 mL')).toBeTruthy();
    expect(getByText('−0.3 kg since 30 Sep')).toBeTruthy();
    expect(getByText(/23\.6/)).toBeTruthy();
    expect(getByText('Normal')).toBeTruthy();
    expect(getByText('of 10,000 steps')).toBeTruthy();

    await fireEvent.press(getByTestId('today-tile-water'));
    await fireEvent.press(getByTestId('today-tile-weight'));
    await fireEvent.press(getByTestId('today-tile-bmi'));
    await fireEvent.press(getByTestId('today-tile-steps'));
    expect(h.onOpenWater).toHaveBeenCalledTimes(1);
    expect(h.onOpenWeight).toHaveBeenCalledTimes(1);
    expect(h.onOpenBmi).toHaveBeenCalledTimes(1);
    expect(h.onOpenSteps).toHaveBeenCalledTimes(1);
    expect(h.onEditGoal).not.toHaveBeenCalled();
  });

  it('speaks the weight change without a sign after up or down', async () => {
    const { getByTestId } = await render(<TodayMetricGrid {...handlers()} />);
    const label = getByTestId('today-tile-weight').props.accessibilityLabel as string;
    expect(label).toContain('down 0.3 kilograms since 30 Sep');
    expect(label).not.toMatch(/[−+-]0\.3/);
  });

  it('asks for height instead of showing a made-up BMI', async () => {
    mockHeightCm = undefined;
    const h = handlers();
    const { getByText, queryByText, getByTestId } = await render(<TodayMetricGrid {...h} />);

    expect(getByText('Add your height')).toBeTruthy();
    expect(queryByText(/23\.6/)).toBeNull();
    await fireEvent.press(getByTestId('today-tile-bmi'));
    expect(h.onEditGoal).toHaveBeenCalledTimes(1);
    expect(h.onOpenWeight).not.toHaveBeenCalled();
  });

  it('adds 250 mL to the selected day, ticks a haptic and offers undo', async () => {
    const { getByTestId, getByText, queryByTestId } = await render(
      <TodayMetricGrid {...handlers()} />
    );
    const now = jest.spyOn(Date, 'now');
    now.mockReturnValue(1000);
    await fireEvent.press(getByTestId('today-water-quick-add'));
    expect(mockAddWater).toHaveBeenCalledWith(250);
    expect(mockHapticLight).toHaveBeenCalledTimes(1);
    expect(getByText('Added 250 mL')).toBeTruthy();
    expect(getByTestId('today-water-chip')).toBeTruthy();

    now.mockReturnValue(2000);
    await fireEvent.press(getByTestId('today-water-undo'));
    now.mockRestore();
    expect(mockAddWater).toHaveBeenLastCalledWith(-250);
    expect(queryByTestId('today-water-undo')).toBeNull();
    expect(getByTestId('today-water-quick-add')).toBeTruthy();
  });

  it('ignores an Undo tap that lands right after the quick add (a double tap on +)', async () => {
    const { getByTestId } = await render(<TodayMetricGrid {...handlers()} />);
    const now = jest.spyOn(Date, 'now');
    now.mockReturnValue(1000);
    await fireEvent.press(getByTestId('today-water-quick-add'));
    now.mockReturnValue(1100);
    await fireEvent.press(getByTestId('today-water-undo'));
    now.mockRestore();
    expect(mockAddWater).toHaveBeenCalledTimes(1);
    expect(mockAddWater).toHaveBeenCalledWith(250);
  });

  it('does not add water on a future day', async () => {
    mockSelectedDate = '2026-12-12';
    const { getByTestId } = await render(<TodayMetricGrid {...handlers()} />);
    await fireEvent.press(getByTestId('today-water-quick-add'));
    expect(mockAddWater).not.toHaveBeenCalled();
    expect(getByTestId('today-water-quick-add').props.accessibilityState.disabled).toBe(true);
  });

  it('hides the hourly bars and their labels when steps have no timed entries', async () => {
    const { queryByTestId, queryByText } = await render(<TodayMetricGrid {...handlers()} />);
    expect(queryByTestId('today-steps-hourly')).toBeNull();
    expect(queryByText('6 AM', { includeHiddenElements: true })).toBeNull();
  });

  it('draws the hourly bars from timed entries, even when they add up to more than the day total', async () => {
    const at = (h: number) => new Date(2026, 11, 10, h).toISOString();
    mockStepEntries = [
      {
        id: 'a',
        steps: 4500,
        startTime: at(8),
        endTime: at(9),
        loggedAt: at(9),
        source: 'health_connect',
      },
      {
        id: 'b',
        steps: 836,
        startTime: at(17),
        endTime: at(18),
        loggedAt: at(18),
        source: 'health_connect',
      },
    ];
    const { getByTestId, getByText } = await render(<TodayMetricGrid {...handlers()} />);
    expect(getByTestId('today-steps-hourly').props.accessibilityLabel).toBe(
      'Step activity by hour, busiest around 8 AM'
    );
    expect(getByText('6 AM', { includeHiddenElements: true })).toBeTruthy();
    expect(getByText('12 PM', { includeHiddenElements: true })).toBeTruthy();
    expect(getByText('6 PM', { includeHiddenElements: true })).toBeTruthy();
  });

  it('shows the real step percent in the ring', async () => {
    const { getByText } = await render(<TodayMetricGrid {...handlers()} />);
    expect(getByText('48%', { includeHiddenElements: true })).toBeTruthy();
  });

  it('shows the latest weigh-in date and a trend only from real readings', async () => {
    const h = handlers();
    mockTrend = [
      { date: '2026-09-30', kg: 72.7 },
      { date: '2026-10-01', kg: 72.4 },
    ];
    const { getByText, getByTestId, queryByTestId } = await render(<TodayMetricGrid {...h} />);
    expect(getByText('Latest recorded · 1 Oct')).toBeTruthy();
    expect(getByText('30 Sep', { includeHiddenElements: true })).toBeTruthy();
    expect(queryByTestId('today-weight-empty')).toBeNull();
    await fireEvent.press(getByTestId('today-log-weight'));
    await fireEvent.press(getByTestId('today-tile-weight'));
    expect(h.onOpenWeight).toHaveBeenCalledTimes(2);
  });

  it('shows the Body measurements title as a heading with no chevron of its own', async () => {
    const { getByTestId } = await render(<TodayMetricGrid {...handlers()} />);
    const header = getByTestId('today-body-header');
    expect(header.props.accessibilityRole).toBe('header');
    expect(header.props.onPress).toBeUndefined();
  });

  it('shows the empty trend state with no weigh-ins', async () => {
    const { getByTestId } = await render(<TodayMetricGrid {...handlers()} />);
    expect(getByTestId('today-weight-empty')).toBeTruthy();
  });

  it('labels the BMI scale at 18.5, 25 and 30+', async () => {
    const { getByText } = await render(<TodayMetricGrid {...handlers()} />);
    expect(getByText('18.5', { includeHiddenElements: true })).toBeTruthy();
    expect(getByText('25', { includeHiddenElements: true })).toBeTruthy();
    expect(getByText('30+', { includeHiddenElements: true })).toBeTruthy();
  });
});
