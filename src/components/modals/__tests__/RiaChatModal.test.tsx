import React from 'react';
import { BackHandler } from 'react-native';
import { render, fireEvent, act, within } from '@testing-library/react-native';
import { RiaChatModal } from '../RiaChatModal';
import type { ChatMessage, ConversationRecord } from '@/services/ai/types/ai.types';

const TS = '2026-11-11T09:00:00.000Z';

const mockOpenOverlay = jest.fn();
const mockSetSelectedDate = jest.fn();
const mockAddMealItem = jest.fn(() => ({ id: 'meal_entry_1' }));
const mockAddWater = jest.fn();
const mockRemoveWaterEntry = jest.fn();
const mockDailyLog = {
  dailyLogs: {},
  totalConsumed: 800,
  remainingCalories: 1200,
  totalProtein: 40,
  totalCarbs: 90,
  totalFat: 30,
  currentLog: { date: '2026-11-11', meals: [], waterMl: 0, steps: 0 },
  addMealItem: mockAddMealItem,
  removeMealItem: jest.fn(),
  addWater: mockAddWater,
  removeWaterEntry: mockRemoveWaterEntry,
  logWeight: jest.fn(),
  selectedDate: '2026-11-09',
  setSelectedDate: mockSetSelectedDate,
  todayStr: '2026-11-11',
};

jest.mock('@/context', () => ({
  useDailyLog: () => mockDailyLog,
  useGoals: () => ({ userGoals: { name: 'Asha', targetProtein: 90 }, updateGoals: jest.fn() }),
  useAuth: () => ({ currentUser: { id: 'test_user_123', name: 'Asha' } }),
}));

jest.mock('@/navigation/OverlayContext', () => ({
  ...jest.requireActual('@/navigation/OverlayContext'),
  useOptionalOverlay: () => ({ activeModal: null, openModal: mockOpenOverlay }),
}));

jest.mock('@/services/ai', () => ({
  AIService: {
    isKeyConfigured: jest.fn(),
    loadChatHistory: jest.fn(),
    loadAllConversations: jest.fn(),
    saveChatHistory: jest.fn(),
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

// Stub card: buttons that call the chat's real handlers
jest.mock('@/features/ria/cards/RiaActionCard', () => {
  const { Pressable, Text } = jest.requireActual('react-native');
  return {
    RiaActionCard: ({ card, messageId, ...p }: any) => {
      if (card.type === 'meal')
        return (
          <>
            <Pressable testID="log-meal" onPress={() => p.onConfirmMeal(messageId, card.data)}>
              <Text>meal</Text>
            </Pressable>
            <Pressable testID="dismiss-meal" onPress={() => p.onDismissMeal(messageId, card.data)}>
              <Text>not now</Text>
            </Pressable>
          </>
        );
      if (card.type === 'water')
        return (
          <Pressable testID="undo-water" onPress={() => p.onUndoWater(messageId, card.data)}>
            <Text>water</Text>
          </Pressable>
        );
      return (
        <Pressable
          testID="log-option"
          onPress={() => p.onLogSuggestionOption(messageId, card.data.options[0])}
        >
          <Text>suggestion</Text>
        </Pressable>
      );
    },
  };
});
jest.mock('../../common/MarkdownText', () => {
  const { Text } = jest.requireActual('react-native');
  return { MarkdownText: ({ content }: any) => <Text>{content}</Text> };
});
jest.mock('expo-image', () => ({ Image: () => null }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

const chat: ChatMessage[] = [
  { id: 'user_1', sender: 'user', text: 'Plan my lunch', timestamp: TS },
  {
    id: 'ria_meal',
    sender: 'ria',
    text: 'Dal and rice',
    timestamp: TS,
    card: {
      type: 'meal',
      data: {
        slot: 'lunch',
        state: 'proposed',
        items: [
          {
            name: 'Dal',
            qty: 1,
            unit: 'katori',
            kcal: 150,
            protein: 9,
            carbs: 20,
            fat: 4,
            source: 'estimate',
          },
        ],
      },
    },
  },
  {
    id: 'ria_water',
    sender: 'ria',
    text: 'Water logged',
    timestamp: TS,
    card: {
      type: 'water',
      data: {
        amountMl: 250,
        state: 'logged',
        loggedAt: 1,
        entryId: 'water_original',
        entryDate: '2026-11-11',
      },
    },
  },
  {
    id: 'ria_snack',
    sender: 'ria',
    text: 'Snack ideas',
    timestamp: TS,
    card: {
      type: 'suggestion',
      data: { options: [{ name: 'Greek yogurt', kcal: 120, protein: 12, carbs: 8, fat: 3 }] },
    },
  },
];

const conversation = (id: string, messages: ChatMessage[]): ConversationRecord => ({
  id,
  title: id,
  createdAt: TS,
  updatedAt: TS,
  messages,
});
const otherChat = [{ id: 'user_2', sender: 'user' as const, text: 'Old question', timestamp: TS }];

const lastSaved = (): ChatMessage[] => {
  const calls = mockAI.saveChatHistory.mock.calls as unknown as [ChatMessage[]][];
  return calls[calls.length - 1][0];
};
const card = (messages: ChatMessage[], id: string) =>
  messages.find(m => m.id === id)!.card!.data as any;

describe('RiaChatModal (Nomzo tab)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockAI.isKeyConfigured.mockResolvedValue(true);
    mockAI.saveChatHistory.mockResolvedValue(undefined);
    mockAI.saveConversation.mockResolvedValue(undefined);
    mockAI.loadChatHistory.mockResolvedValue(chat);
    mockAI.loadAllConversations.mockResolvedValue([
      conversation('conv_current', chat.slice(0, 1)),
      conversation('conv_other', otherChat),
    ]);
  });

  it('explains key setup and opens it from both welcome actions', async () => {
    mockAI.isKeyConfigured.mockResolvedValue(false);
    const screen = await render(<RiaChatModal />);
    const setup = await screen.findByLabelText('Set up Gemini');
    expect(screen.getByText(/A key is a private code from Google/)).toBeTruthy();
    await fireEvent.press(setup);
    await fireEvent.press(screen.getByLabelText('Learn how to get a Gemini API key'));
    expect(mockOpenOverlay).toHaveBeenCalledTimes(2);
    expect(mockOpenOverlay).toHaveBeenNthCalledWith(1, { type: 'byokSetup' });
    expect(mockOpenOverlay).toHaveBeenNthCalledWith(2, {
      type: 'byokSetup',
      initialView: 'instructions',
    });
  });

  it('reports composer focus so navigation can make room for the keyboard', async () => {
    const onComposerFocusChange = jest.fn();
    const screen = await render(<RiaChatModal onComposerFocusChange={onComposerFocusChange} />);
    const input = await screen.findByLabelText('Message Nomzo');
    await fireEvent(input, 'focus');
    expect(onComposerFocusChange).toHaveBeenLastCalledWith(true);
    await fireEvent(input, 'blur');
    expect(onComposerFocusChange).toHaveBeenLastCalledWith(false);
  });

  it('keeps follow-ups in the conversation, not in a fixed row above the composer', async () => {
    const screen = await render(<RiaChatModal />);
    const input = await screen.findByLabelText('Message Nomzo');
    await screen.findByTestId('log-meal');
    const timeline = screen.getByTestId('nomzo-timeline');
    const chips = screen.getAllByLabelText(/^Ask Nomzo:/);
    expect(chips.length).toBeGreaterThan(0);
    // They scroll with the messages under the newest reply
    expect(within(timeline).getAllByLabelText(/^Ask Nomzo:/)).toHaveLength(chips.length);
    await fireEvent(input, 'focus');
    expect(screen.getAllByLabelText(/^Ask Nomzo:/)).toHaveLength(chips.length);
    await fireEvent(input, 'blur');
    await fireEvent.scroll(screen.getByTestId('nomzo-timeline'), {
      nativeEvent: {
        contentOffset: { x: 0, y: 0 },
        contentSize: { width: 300, height: 2000 },
        layoutMeasurement: { width: 300, height: 500 },
      },
    });
    expect(screen.getByLabelText('Scroll to latest message')).toBeTruthy();
  });

  it('keeps older and newer messages accessible in a long conversation', async () => {
    const longChat: ChatMessage[] = Array.from({ length: 200 }, (_, index) => ({
      id: `long-${index}`,
      sender: index % 2 ? 'ria' : 'user',
      text: `Message ${index}`,
      timestamp: TS,
    }));
    mockAI.loadChatHistory.mockResolvedValue(longChat);
    const screen = await render(<RiaChatModal />);
    expect(await screen.findByText('Message 0')).toBeTruthy();
    expect(screen.getByText('Message 199')).toBeTruthy();
    await fireEvent.scroll(screen.getByTestId('nomzo-timeline'), {
      nativeEvent: {
        contentOffset: { x: 0, y: 0 },
        contentSize: { width: 300, height: 10000 },
        layoutMeasurement: { width: 300, height: 500 },
      },
    });
    expect(screen.getByLabelText('Scroll to latest message')).toBeTruthy();
  });

  it('preserves the selected date while Nomzo uses today', async () => {
    const screen = await render(<RiaChatModal />);
    await screen.findByTestId('log-meal');
    expect(mockSetSelectedDate).not.toHaveBeenCalled();
  });

  it('saves the logged meal state with the chat', async () => {
    const screen = await render(<RiaChatModal />);
    await fireEvent.press(await screen.findByTestId('log-meal'));

    expect(mockAddMealItem).toHaveBeenCalledTimes(1);
    // kcal is the total for the qty, so the item is logged once (TD-H1)
    expect(mockAddMealItem).toHaveBeenCalledWith(
      'lunch',
      expect.objectContaining({ calories: 150, servingUnit: '1 katori' }),
      1,
      undefined,
      '2026-11-11'
    );
    const saved = card(lastSaved(), 'ria_meal');
    expect(saved.state).toBe('logged');
    expect(saved.entryIds).toEqual(['meal_entry_1']);
  });

  it('Not now saves the meal card as dismissed without logging', async () => {
    const screen = await render(<RiaChatModal />);
    await fireEvent.press(await screen.findByTestId('dismiss-meal'));

    expect(mockAddMealItem).not.toHaveBeenCalled();
    expect(card(lastSaved(), 'ria_meal').state).toBe('dismissed');
  });

  it('water Undo removes the water and saves the card as not logged', async () => {
    const screen = await render(<RiaChatModal />);
    await fireEvent.press(await screen.findByTestId('undo-water'));

    expect(mockRemoveWaterEntry).toHaveBeenCalledWith('water_original', '2026-11-11');
    expect(mockAddWater).not.toHaveBeenCalled();
    expect(card(lastSaved(), 'ria_water').state).toBe('proposed');
  });

  it('remembers which suggestion options were logged', async () => {
    // 17:00 is the snacks window
    const hours = jest.spyOn(Date.prototype, 'getHours').mockReturnValue(17);
    const screen = await render(<RiaChatModal />);
    await fireEvent.press(await screen.findByTestId('log-option'));

    expect(mockAddMealItem).toHaveBeenCalledWith(
      'snacks',
      expect.anything(),
      1,
      undefined,
      '2026-11-11'
    );
    expect(card(lastSaved(), 'ria_snack').loggedOptions).toEqual(['Greek yogurt']);
    hours.mockRestore();
  });

  it('opening another chat updates the current chat record instead of adding a copy', async () => {
    const screen = await render(<RiaChatModal />);
    await screen.findByTestId('log-meal');
    await fireEvent.press(screen.getByLabelText('Chat history'));
    await fireEvent.press(screen.getByLabelText('Open conversation conv_other'));

    expect(mockAI.saveConversation).toHaveBeenCalledTimes(1);
    expect((mockAI.saveConversation.mock.calls[0] as any)[0].id).toBe('conv_current');
    expect(lastSaved()).toEqual(otherChat);
  });

  it('offers Retry only on the newest failed reply', async () => {
    const failed = (id: string, text: string): ChatMessage[] => [
      { id: `u_${id}`, sender: 'user', text, timestamp: TS },
      {
        id: `e_${id}`,
        sender: 'ria',
        text: 'Something went wrong',
        timestamp: TS,
        isError: true,
        errorCode: 'UNKNOWN',
      },
    ];
    mockAI.loadChatHistory.mockResolvedValue([...failed('1', 'first'), ...failed('2', 'second')]);
    const screen = await render(<RiaChatModal />);
    await screen.findAllByText("Nomzo couldn't answer");
    expect(screen.getAllByLabelText('Retry')).toHaveLength(1);
  });

  it('opening the chat that is already open just closes the list', async () => {
    const screen = await render(<RiaChatModal />);
    await screen.findByTestId('log-meal');
    await fireEvent.press(screen.getByLabelText('Chat history'));
    await fireEvent.press(screen.getByLabelText('Open conversation conv_current'));

    expect(mockAI.saveConversation).not.toHaveBeenCalled();
    expect(screen.queryByText('Recent conversations')).toBeNull();
  });

  it('Android back closes the history sheet instead of leaving the tab', async () => {
    const addListener = jest.spyOn(BackHandler, 'addEventListener');
    const screen = await render(<RiaChatModal />);
    await screen.findByTestId('log-meal');
    await fireEvent.press(screen.getByLabelText('Chat history'));
    expect(screen.getByText('Conversations')).toBeTruthy();

    const handler = addListener.mock.calls[addListener.mock.calls.length - 1][1] as () => boolean;
    let handled = false;
    await act(async () => {
      handled = handler();
    });

    expect(handled).toBe(true);
    expect(screen.queryByText('Recent conversations')).toBeNull();
    addListener.mockRestore();
  });
});
