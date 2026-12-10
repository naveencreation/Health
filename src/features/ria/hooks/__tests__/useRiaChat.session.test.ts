import { AIErrorMapper } from '@/services/ai/errors/AIErrorMapper';
import { renderHook, act, waitFor } from '@testing-library/react-native';
import type { ChatMessage } from '@/services/ai/types/ai.types';
import { AIService } from '@/services/ai';
import { useRiaChat } from '../useRiaChat';

jest.mock('@/context', () => ({
  useDailyLog: () => ({
    dailyLogs: {},
    totalConsumed: 0,
    remainingCalories: 2000,
    totalProtein: 0,
    totalCarbs: 0,
    totalFat: 0,
    currentLog: { date: '2026-11-11', meals: [], waterMl: 0, steps: 0, activities: [] },
    addMealItem: jest.fn(),
    removeMealItem: jest.fn(),
    addWater: jest.fn(),
    logWeight: jest.fn(),
    selectedDate: '2026-11-11',
    setSelectedDate: jest.fn(),
    todayStr: '2026-11-11',
  }),
  useGoals: () => ({ userGoals: { name: 'Asha' }, updateGoals: jest.fn() }),
  useAuth: () => ({ currentUser: { id: 'test_user_123', name: 'Asha Rao' } }),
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

const ai = AIService as unknown as Record<string, jest.Mock>;

describe('useRiaChat session', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSaved.length = 0;
  });

  it('greets by first name and loads the saved history', async () => {
    mockSaved.push({ id: 'a', sender: 'user', text: 'hi', timestamp: '2026-11-11T08:00:00.000Z' });
    const { result } = await renderHook(() => useRiaChat());
    await waitFor(() => expect(result.current.messages).toHaveLength(1));
    expect(result.current.firstName).toBe('Asha');
  });

  it('drops the message and reports no_key when Gemini is not connected', async () => {
    ai.isKeyConfigured.mockResolvedValue(false);
    const { result } = await renderHook(() => useRiaChat());
    const onAccepted = jest.fn();
    let outcome: unknown;
    await act(async () => {
      outcome = await result.current.sendMessage('how am I doing?', { onAccepted });
    });
    expect(outcome).toBe('no_key');
    expect(onAccepted).toHaveBeenCalled();
    expect(result.current.messages).toHaveLength(0);
    expect(ai.streamChat).not.toHaveBeenCalled();
  });

  it('ignores blank text', async () => {
    const { result } = await renderHook(() => useRiaChat());
    let outcome: unknown;
    await act(async () => {
      outcome = await result.current.sendMessage('   ');
    });
    expect(outcome).toBe('ignored');
    expect(ai.isKeyConfigured).not.toHaveBeenCalled();
  });

  it('appends the user message and the reply, and saves the chat', async () => {
    ai.isKeyConfigured.mockResolvedValue(true);
    ai.streamChat.mockResolvedValue('You are on track.');
    const { result } = await renderHook(() => useRiaChat());
    const onSettled = jest.fn();
    let outcome: unknown;
    await act(async () => {
      outcome = await result.current.sendMessage('status?', { onSettled });
    });
    expect(outcome).toBe('sent');
    expect(onSettled).toHaveBeenCalled();
    expect(result.current.messages.map(m => m.sender)).toEqual(['user', 'ria']);
    expect(result.current.messages[1].text).toBe('You are on track.');
    expect(ai.saveChatHistory).toHaveBeenCalled();
    expect(result.current.isStreaming).toBe(false);
  });

  it('shows the mapped error text with its code, never the raw message', async () => {
    ai.isKeyConfigured.mockResolvedValue(true);
    ai.streamChat.mockRejectedValue(
      AIErrorMapper.createError('QUOTA_EXCEEDED', 'raw {"x":1} detail')
    );
    const { result } = await renderHook(() => useRiaChat());
    await act(async () => {
      await result.current.sendMessage('status?');
    });
    const last = result.current.messages[result.current.messages.length - 1];
    expect(last).toMatchObject({ sender: 'ria', isError: true, errorCode: 'QUOTA_EXCEEDED' });
    expect(last.text).not.toContain('raw');
    expect(result.current.messages[0].sender).toBe('user');
  });

  it('retryLastReply re-asks the last question without duplicating it', async () => {
    ai.isKeyConfigured.mockResolvedValue(true);
    ai.streamChat.mockRejectedValueOnce(
      AIErrorMapper.createError('NETWORK_ERROR', 'offline', undefined, true)
    );
    const { result } = await renderHook(() => useRiaChat());
    await act(async () => {
      await result.current.sendMessage('status?');
    });
    expect(result.current.messages[result.current.messages.length - 1].isError).toBe(true);
    ai.streamChat.mockResolvedValueOnce('All good.');
    await act(async () => {
      await result.current.retryLastReply();
    });
    const texts = result.current.messages.map(m => m.text);
    expect(texts.filter(t => t === 'status?')).toHaveLength(1);
    expect(result.current.messages.some(m => m.isError)).toBe(false);
    expect(texts[texts.length - 1]).toBe('All good.');
  });

  it('retryLastReply keeps the question and the error when the key is gone', async () => {
    ai.isKeyConfigured.mockResolvedValueOnce(true);
    ai.streamChat.mockRejectedValueOnce(
      AIErrorMapper.createError('NETWORK_ERROR', 'offline', undefined, true)
    );
    const { result } = await renderHook(() => useRiaChat());
    await act(async () => {
      await result.current.sendMessage('status?');
    });
    const before = result.current.messages;
    ai.isKeyConfigured.mockResolvedValueOnce(false);
    let outcome: string | undefined;
    await act(async () => {
      outcome = await result.current.retryLastReply();
    });
    expect(outcome).toBe('no_key');
    expect(result.current.messages).toEqual(before);
    expect(result.current.messages.filter(m => m.text === 'status?')).toHaveLength(1);
  });
});
