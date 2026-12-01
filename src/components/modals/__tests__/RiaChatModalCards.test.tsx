import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { RiaChatModal } from '../RiaChatModal';
import type { ChatMessage } from '@/services/ai/types/ai.types';

const TS = '2026-11-11T09:00:00.000Z';

const mockAddMealItem = jest.fn(() => ({ id: 'meal_entry_1' }));
const mockAddWater = jest.fn();
const mockLogWeight = jest.fn();
const mockUpdateGoals = jest.fn();

jest.mock('@/context', () => ({
  useDailyLog: () => ({
    dailyLogs: {},
    totalConsumed: 0,
    remainingCalories: 2000,
    totalProtein: 0,
    totalCarbs: 0,
    totalFat: 0,
    currentLog: { date: '2026-11-11', meals: [], waterMl: 0, steps: 0 },
    addMealItem: mockAddMealItem,
    removeMealItem: jest.fn(),
    addWater: mockAddWater,
    logWeight: mockLogWeight,
    selectedDate: '2026-11-11',
    setSelectedDate: jest.fn(),
    todayStr: '2026-11-11',
  }),
  useGoals: () => ({
    userGoals: { name: 'Asha', gender: 'female', age: 30 },
    updateGoals: mockUpdateGoals,
  }),
  useAuth: () => ({ currentUser: { id: 'test_user_123', name: 'Asha' } }),
}));
jest.mock('@/navigation/OverlayContext', () => ({
  ...jest.requireActual('@/navigation/OverlayContext'),
  useOptionalOverlay: () => null,
}));
jest.mock('@/services/ai', () => ({
  AIService: {
    isKeyConfigured: jest.fn().mockResolvedValue(true),
    loadChatHistory: jest.fn(),
    loadAllConversations: jest.fn().mockResolvedValue([]),
    saveChatHistory: jest.fn().mockResolvedValue(undefined),
    saveConversation: jest.fn(),
    clearChatHistory: jest.fn(),
    streamChat: jest.fn(),
  },
  MetabolicAdaptiveEngine: { analyzeMetabolism: jest.fn() },
}));
const mockAI = jest.requireMock('@/services/ai').AIService as Record<string, jest.Mock>;
jest.mock('@/services/ai/cards/RiaCardParser', () => ({
  RiaCardParser: { parseMessage: jest.fn() },
}));
jest.mock('../../common/MarkdownText', () => {
  const { Text } = jest.requireActual('react-native');
  return { MarkdownText: ({ content }: any) => <Text>{content}</Text> };
});
jest.mock('expo-image', () => ({ Image: () => null }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

const item = {
  name: 'Dal',
  qty: 1,
  unit: 'katori',
  kcal: 150,
  protein: 9,
  carbs: 20,
  fat: 4,
  source: 'estimate' as const,
};

const planCard = (calories: number): ChatMessage => ({
  id: 'ria_plan',
  sender: 'ria',
  text: 'New plan',
  timestamp: TS,
  card: {
    type: 'plan_change',
    data: {
      calories,
      protein: 110,
      carbs: 170,
      fat: 55,
      currentCalories: 1800,
      currentProtein: 90,
      currentCarbs: 200,
      currentFat: 55,
      reason: 'Slower loss',
      state: 'proposed',
    },
  },
});

const base: ChatMessage[] = [{ id: 'user_1', sender: 'user', text: 'hi', timestamp: TS }];

describe('RiaChatModal with the real action cards', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('confirming a water card adds the water once', async () => {
    mockAI.loadChatHistory.mockResolvedValue([
      ...base,
      {
        id: 'ria_water',
        sender: 'ria',
        text: 'Water',
        timestamp: TS,
        card: { type: 'water', data: { amountMl: 250, state: 'proposed' } },
      },
    ]);
    const screen = await render(<RiaChatModal />);
    await fireEvent.press(await screen.findByLabelText('Log 250 millilitres of water'));

    expect(mockAddWater).toHaveBeenCalledTimes(1);
    expect(mockAddWater).toHaveBeenCalledWith(250, 'water', '2026-11-11', expect.stringMatching(/^water_ria_/));
  });

  it('confirming a weight card logs that weight once', async () => {
    mockAI.loadChatHistory.mockResolvedValue([
      ...base,
      {
        id: 'ria_weight',
        sender: 'ria',
        text: 'Weight',
        timestamp: TS,
        card: {
          type: 'weight',
          data: { weightKg: 72.4, previousWeightKg: 72.8, deltaKg: -0.4, state: 'proposed' },
        },
      },
    ]);
    const screen = await render(<RiaChatModal />);
    await fireEvent.press(await screen.findByLabelText('Save weigh-in, 72.4 kilograms'));

    expect(mockLogWeight).toHaveBeenCalledTimes(1);
    expect(mockLogWeight).toHaveBeenCalledWith(72.4, '2026-11-11');
  });

  it('a meal card with a duplicate warning shows it and still logs on Log again', async () => {
    mockAI.loadChatHistory.mockResolvedValue([
      ...base,
      {
        id: 'ria_meal',
        sender: 'ria',
        text: 'Lunch',
        timestamp: TS,
        card: {
          type: 'meal',
          data: {
            slot: 'lunch',
            state: 'proposed',
            items: [item],
            duplicateWarning: 'You logged this 4m ago.',
          },
        },
      },
    ]);
    const screen = await render(<RiaChatModal />);
    expect(await screen.findByText('You logged this 4m ago.')).toBeTruthy();

    await fireEvent.press(screen.getByText('Log again'));
    expect(mockAddMealItem).toHaveBeenCalledTimes(1);
  });

  it('applies a safe plan change to the goals', async () => {
    mockAI.loadChatHistory.mockResolvedValue([...base, planCard(1650)]);
    const screen = await render(<RiaChatModal />);
    await fireEvent.press(await screen.findByText('Apply new plan'));

    expect(mockUpdateGoals).toHaveBeenCalledWith(
      expect.objectContaining({ dailyCalorieBudget: 1650, targetProtein: 110 })
    );
  });

  it('does not apply a plan below the calorie floor and tells the user', async () => {
    mockAI.loadChatHistory.mockResolvedValue([...base, planCard(600)]);
    const screen = await render(<RiaChatModal />);
    await fireEvent.press(await screen.findByText('Apply new plan'));

    expect(mockUpdateGoals).not.toHaveBeenCalled();
    expect(await screen.findByText(/outside safe limits/)).toBeTruthy();
  });
});
