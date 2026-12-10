import React from 'react';
import { StyleSheet } from 'react-native';
import { render } from '@testing-library/react-native';
import { RiaChatModal } from '../RiaChatModal';
import { RIA_CARD_SPECS } from '@/services/ai/cards/cardRegistry';
import { CARD_GALLERY, cardGalleryMessages } from '@/features/ria/cards/__fixtures__/cardGallery';

jest.mock('@/context', () => ({
  useDailyLog: () => ({
    dailyLogs: {},
    totalConsumed: 0,
    remainingCalories: 2000,
    totalProtein: 0,
    totalCarbs: 0,
    totalFat: 0,
    currentLog: { date: '2026-12-10', meals: [], waterMl: 0, steps: 0 },
    addMealItem: jest.fn(() => ({ id: 'meal_entry_1' })),
    removeMealItem: jest.fn(),
    addWater: jest.fn(),
    logWeight: jest.fn(),
    selectedDate: '2026-12-10',
    setSelectedDate: jest.fn(),
    todayStr: '2026-12-10',
  }),
  useGoals: () => ({
    userGoals: { name: 'Asha', gender: 'female', age: 30 },
    updateGoals: jest.fn(),
  }),
  useAuth: () => ({ currentUser: { id: 'test_user_123', name: 'Asha' } }),
}));
jest.mock('@/navigation/OverlayContext', () => ({
  ...jest.requireActual('@/navigation/OverlayContext'),
  useOptionalOverlay: () => null,
}));
jest.mock('@/features/training/hooks/useTraining', () => ({ useOptionalTraining: () => null }));
jest.mock('@/features/training/hooks/useStartWorkout', () => ({
  useOptionalStartWorkout: () => ({ start: jest.fn() }),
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

const TEST_ID: Record<string, string> = {
  meal: 'ria-action-card-meal',
  suggestion: 'ria-action-card-suggestion',
  water: 'ria-action-card-water',
  weight: 'ria-action-card-weight',
  day_review: 'ria-action-card-day-review',
  plan_change: 'ria-action-card-plan-change',
  visual_macro_split: 'ria-action-card-visual-macro-split',
  plate_distribution: 'ria-action-card-plate-distribution',
  workout: 'ria-action-card-workout',
};

describe('Nomzo chat card gallery', () => {
  beforeEach(() => {
    mockAI.loadChatHistory.mockResolvedValue(cardGalleryMessages());
  });

  it('covers every card type in the registry', () => {
    const covered = new Set(CARD_GALLERY.map(e => e.card.type));
    for (const spec of RIA_CARD_SPECS) expect(covered).toContain(spec.cardType);
  });

  it('shows every question and answer', async () => {
    const screen = await render(<RiaChatModal />);
    for (const entry of CARD_GALLERY) {
      expect(await screen.findByText(entry.question)).toBeTruthy();
      expect(screen.getByText(entry.answer)).toBeTruthy();
    }
  });

  it('renders every card inside the bubble without its own frame', async () => {
    const screen = await render(<RiaChatModal />);
    await screen.findByText(CARD_GALLERY[0].question);
    for (const type of Object.keys(TEST_ID)) {
      const cards = screen.getAllByTestId(TEST_ID[type]);
      expect(cards.length).toBeGreaterThan(0);
      for (const card of cards) {
        const style = StyleSheet.flatten(card.props.style) ?? {};
        // Dismissed cards collapse to a dashed one-liner, which keeps its own outline
        if (style.borderStyle === 'dashed') continue;
        expect(style.borderWidth ?? 0).toBe(0);
        expect(style.backgroundColor).toBeUndefined();
      }
    }
  });

  it('shows the key data on each card', async () => {
    const screen = await render(<RiaChatModal />);
    await screen.findByText(CARD_GALLERY[0].question);
    const expected: (string | RegExp)[] = [
      'Roti',
      'You logged this 4m ago. Add again?',
      /Greek yogurt/,
      'Roasted chana',
      'You hit your protein at breakfast and lunch.',
      'Add a protein snack in the evening.',
      'Apply new plan',
      'Today so far',
      'Swap a third of the rice for more salad.',
      'Full Body Quick Session',
      'Goblet squat',
      'Start now',
    ];
    for (const text of expected) expect(screen.getAllByText(text).length).toBeGreaterThan(0);
  });
});
