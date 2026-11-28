import type { Ionicons } from '@expo/vector-icons';
import type { ChatMessage } from '@/services/ai/types/ai.types';

type IconName = keyof typeof Ionicons.glyphMap;

export type ContextualAction = {
  id: string;
  label: string;
  prompt: string;
  icon: IconName;
};

export const FALLBACK_ACTIONS: ContextualAction[] = [
  {
    label: 'Plan a high-protein dinner',
    prompt: 'Plan a high-protein dinner',
    icon: 'restaurant-outline' as const,
  },
  {
    label: 'Fit biryani into today',
    prompt: 'Can I fit biryani into today’s calories?',
    icon: 'pie-chart-outline' as const,
  },
  {
    label: 'Find a snack under 120 kcal',
    prompt: 'Find me a snack under 120 calories',
    icon: 'cafe-outline' as const,
  },
  {
    label: 'How did my week go?',
    prompt: 'How did my week go?',
    icon: 'bar-chart-outline' as const,
  },
].map((action, index) => ({ ...action, id: `fallback_${index}` }));

export type SuggestionContext = {
  remainingCalories: number;
  totalProtein: number;
  targetProtein?: number;
  currentHour: number;
};

export const getContextualActions = (
  messages: ChatMessage[],
  context: SuggestionContext
): ContextualAction[] => {
  const latestUser = [...messages].reverse().find(message => message.sender === 'user');
  const latestRia = [...messages].reverse().find(message => message.sender === 'ria');
  if (!latestUser) return FALLBACK_ACTIONS;

  const conversationText = `${latestUser?.text || ''} ${latestRia?.text || ''}`.toLowerCase();
  const proteinGap = (context.targetProtein ?? 0) - context.totalProtein;

  if (conversationText.includes('biryani')) {
    return [
      {
        id: 'biryani_portion',
        label: 'How much should I eat?',
        prompt: 'How much biryani should I eat?',
        icon: 'restaurant-outline',
      },
      {
        id: 'biryani_lighter',
        label: 'Make this meal lighter',
        prompt: 'How can I make this biryani meal lighter?',
        icon: 'options-outline',
      },
      {
        id: 'biryani_log',
        label: 'Log this meal',
        prompt: 'Help me estimate and log this biryani meal',
        icon: 'add-circle-outline',
      },
    ];
  }

  if (conversationText.includes('snack') || conversationText.includes('hunger')) {
    return [
      {
        id: 'snack_protein',
        label: 'Show a protein snack',
        prompt: 'Show me a filling high-protein snack',
        icon: 'nutrition-outline',
      },
      {
        id: 'snack_sweet',
        label: 'Something sweet',
        prompt: 'Suggest a healthy sweet snack under 150 calories',
        icon: 'ice-cream-outline',
      },
      {
        id: 'snack_log',
        label: 'Log a snack',
        prompt: 'Help me estimate and log my snack',
        icon: 'add-circle-outline',
      },
    ];
  }

  if (conversationText.includes('water') || conversationText.includes('hydration')) {
    return [
      {
        id: 'water_now',
        label: 'How much should I drink?',
        prompt: 'How much water should I drink right now?',
        icon: 'water-outline',
      },
      {
        id: 'water_goal',
        label: 'Check my water goal',
        prompt: 'How am I doing against my water goal today?',
        icon: 'analytics-outline',
      },
      {
        id: 'water_log',
        label: 'Log a glass',
        prompt: 'Help me log a glass of water',
        icon: 'add-circle-outline',
      },
    ];
  }

  if (conversationText.includes('protein') || proteinGap >= 20) {
    return [
      {
        id: 'protein_dinner',
        label: 'Add protein to dinner',
        prompt: 'How can I add more protein to dinner?',
        icon: 'restaurant-outline',
      },
      {
        id: 'protein_snack',
        label: 'Find a protein snack',
        prompt: 'Find me a high-protein snack',
        icon: 'nutrition-outline',
      },
      {
        id: 'protein_target',
        label: 'Check my protein target',
        prompt: 'How much protein do I still need today?',
        icon: 'analytics-outline',
      },
    ];
  }

  if (context.remainingCalories > 0 && context.remainingCalories <= 550) {
    return [
      {
        id: 'remaining_meal',
        label: `Use my ${context.remainingCalories} kcal`,
        prompt: `What can I eat with ${context.remainingCalories} calories remaining?`,
        icon: 'pie-chart-outline',
      },
      {
        id: 'remaining_dinner',
        label: 'Plan a light meal',
        prompt: 'Plan a light meal that fits my remaining calories',
        icon: 'restaurant-outline',
      },
      {
        id: 'remaining_snack',
        label: 'Find a small snack',
        prompt: 'Find a snack that fits my remaining calories',
        icon: 'cafe-outline',
      },
    ];
  }

  if (context.currentHour >= 18) {
    return [
      {
        id: 'evening_dinner',
        label: 'Plan a light dinner',
        prompt: 'Plan a balanced light dinner for tonight',
        icon: 'restaurant-outline',
      },
      {
        id: 'evening_review',
        label: 'Review today',
        prompt: 'Give me a quick review of my nutrition today',
        icon: 'analytics-outline',
      },
      {
        id: 'evening_snack',
        label: 'Find an evening snack',
        prompt: 'Suggest a healthy evening snack',
        icon: 'cafe-outline',
      },
    ];
  }

  return FALLBACK_ACTIONS;
};
