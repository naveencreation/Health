import { renderHook, act, waitFor } from '@testing-library/react-native';
import type { ChatMessage, PlanChangeCardData } from '@/services/ai/types/ai.types';
import { useRiaChat } from '../useRiaChat';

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
    addMealItem: jest.fn(),
    removeMealItem: jest.fn(),
    addWater: jest.fn(),
    logWeight: jest.fn(),
    selectedDate: '2026-11-11',
    setSelectedDate: jest.fn(),
    todayStr: '2026-11-11',
  }),
  useGoals: () => ({
    userGoals: { name: 'Asha', gender: 'male', age: 30 },
    updateGoals: mockUpdateGoals,
  }),
  useAuth: () => ({ currentUser: { id: 'test_user_123', name: 'Asha' } }),
}));

const mockSaved: ChatMessage[] = [];
jest.mock('@/services/ai', () => ({
  AIService: {
    isKeyConfigured: jest.fn(),
    loadChatHistory: jest.fn(async () => mockSaved),
    loadAllConversations: jest.fn(async () => []),
    saveChatHistory: jest.fn(),
    saveConversation: jest.fn(),
    clearChatHistory: jest.fn(),
    streamChat: jest.fn(),
  },
  MetabolicAdaptiveEngine: { analyzeMetabolism: jest.fn() },
}));

const planCard = (over: Partial<PlanChangeCardData>): ChatMessage => ({
  id: 'm1',
  sender: 'ria',
  text: 'Try this',
  timestamp: '2026-11-11T09:00:00.000Z',
  card: {
    type: 'plan_change',
    data: {
      calories: 1800,
      protein: 120,
      carbs: 200,
      fat: 60,
      currentCalories: 2000,
      currentProtein: 100,
      currentCarbs: 250,
      currentFat: 65,
      reason: 'r',
      state: 'proposed',
      ...over,
    },
  },
});

const load = async (msg: ChatMessage) => {
  mockSaved.splice(0, mockSaved.length, msg);
  const hook = await renderHook(() => useRiaChat());
  await waitFor(() => expect(hook.result.current.messages).toHaveLength(1));
  return hook;
};

describe('useRiaChat plan change', () => {
  beforeEach(() => mockUpdateGoals.mockClear());

  it('applies a valid plan and marks the card applied', async () => {
    const { result } = await load(planCard({}));
    await act(async () =>
      result.current.cardHandlers.onApplyPlanChange?.(
        'm1',
        planCard({}).card!.data as PlanChangeCardData
      )
    );
    expect(mockUpdateGoals).toHaveBeenCalledWith({
      dailyCalorieBudget: 1800,
      targetProtein: 120,
      targetCarbs: 200,
      targetFat: 60,
    });
    expect(result.current.messages[0].card).toMatchObject({ data: { state: 'applied' } });
  });

  it('rejects out-of-range macros, keeps the card proposed and shows an error message', async () => {
    const bad = planCard({ protein: 5000 });
    const { result } = await load(bad);
    await act(async () =>
      result.current.cardHandlers.onApplyPlanChange?.('m1', bad.card!.data as PlanChangeCardData)
    );
    expect(mockUpdateGoals).not.toHaveBeenCalled();
    expect(result.current.messages[0].card).toMatchObject({ data: { state: 'proposed' } });
    expect(result.current.messages).toHaveLength(2);
    expect(result.current.messages[1].isError).toBe(true);
  });
});
