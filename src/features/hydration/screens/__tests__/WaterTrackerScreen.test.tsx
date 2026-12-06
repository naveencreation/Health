import React from 'react';
import { act, render, fireEvent } from '@testing-library/react-native';
import { WaterTrackerScreen } from '../WaterTrackerScreen';

jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

const mockAddWater = jest.fn();
const mockRemoveWaterEntry = jest.fn();
let mockDaily = {
  selectedDate: '2026-11-10',
  todayStr: '2026-11-10',
  dailyLogs: { '2026-11-10': { waterMl: 500 } } as Record<string, { waterMl: number }>,
};
jest.mock('@/context', () => ({
  useDailyLog: () => ({
    ...mockDaily,
    addWater: mockAddWater,
    removeWaterEntry: mockRemoveWaterEntry,
  }),
}));

jest.mock('@/navigation/useSubScreenStack', () => ({
  useSubScreenStack: () => ({
    stack: [],
    closing: null,
    open: jest.fn(),
    close: jest.fn(),
    handleClosed: jest.fn(),
    isOpen: () => false,
  }),
}));
jest.mock('../../hooks/useHydrationPrefs', () => ({
  useHydrationPrefs: () => ({
    cupSizeMl: 250,
    beverage: 'water',
    customPresets: [],
    selectCup: jest.fn(),
    addCustomPreset: jest.fn(),
  }),
}));
jest.mock('@/components/dashboard/TopDateStrip', () => ({ TopDateStrip: () => null }));
jest.mock('../../components/WaterHistoryCard', () => ({ WaterHistoryCard: () => null }));
jest.mock('../../modals/DailyWaterGoalModal', () => ({ DailyWaterGoalModal: () => null }));
jest.mock('../../modals/CupSizeModal', () => ({ CupSizeModal: () => null }));
jest.mock('../../modals/HydrationSettingsModal', () => ({ HydrationSettingsModal: () => null }));
jest.mock('../../components/HeroDropletCard', () => {
  const { Pressable, Text } = jest.requireActual('react-native');
  return {
    HeroDropletCard: ({ onDrink, onDeduct }: any) => (
      <>
        <Pressable testID="drink" onPress={() => onDrink(250, 'water')}>
          <Text>drink</Text>
        </Pressable>
        <Pressable testID="deduct" onPress={() => onDeduct(250, 'water')}>
          <Text>deduct</Text>
        </Pressable>
      </>
    ),
  };
});

describe('WaterTrackerScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
    mockDaily = {
      selectedDate: '2026-11-10',
      todayStr: '2026-11-10',
      dailyLogs: { '2026-11-10': { waterMl: 500 } },
    };
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  it('adding water shows an undo toast and Undo restores the amount on that date', async () => {
    const screen = await render(<WaterTrackerScreen onBack={jest.fn()} />);
    await fireEvent.press(screen.getByTestId('drink'));

    expect(mockAddWater).toHaveBeenCalledWith(250, 'water', '2026-11-10', expect.any(String));
    const entryId = mockAddWater.mock.calls[0][3];
    expect(screen.getByText('Added 250 mL Water')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Undo adding 250 mL Water'));
    expect(mockRemoveWaterEntry).toHaveBeenCalledWith(entryId, '2026-11-10');
    expect(screen.queryByText('Added 250 mL Water')).toBeNull();
  });

  it('the undo toast goes away by itself and no undo is left to fire', async () => {
    const screen = await render(<WaterTrackerScreen onBack={jest.fn()} />);
    await fireEvent.press(screen.getByTestId('drink'));
    await act(async () => {
      jest.advanceTimersByTime(5000);
    });
    expect(screen.queryByText('Added 250 mL Water')).toBeNull();
    expect(mockAddWater).toHaveBeenCalledTimes(1);
  });

  it('does not add or deduct water on a future date', async () => {
    mockDaily.selectedDate = '2026-11-12';
    const screen = await render(<WaterTrackerScreen onBack={jest.fn()} />);
    await fireEvent.press(screen.getByTestId('drink'));
    await fireEvent.press(screen.getByTestId('deduct'));
    expect(mockAddWater).not.toHaveBeenCalled();
  });

  it('deduct is ignored when nothing was drunk that day', async () => {
    mockDaily.dailyLogs = {};
    const screen = await render(<WaterTrackerScreen onBack={jest.fn()} />);
    await fireEvent.press(screen.getByTestId('deduct'));
    expect(mockAddWater).not.toHaveBeenCalled();
  });
});
