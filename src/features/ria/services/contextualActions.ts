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
  /** Meals logged today; omit when unknown. */
  mealsLoggedToday?: number;
};

type Chip = [label: string, prompt: string, icon: IconName];

const chips = (prefix: string, list: Chip[]): ContextualAction[] =>
  list.map(([label, prompt, icon], i) => ({ id: `${prefix}_${i}`, label, prompt, icon }));

/** Chips that follow the topic of Nomzo's latest reply, most relevant first. */
const TOPIC_CHIPS: { id: string; test: RegExp; list: Chip[] }[] = [
  {
    id: 'workout',
    test: /\b(workout|exercise|training|gym|session|lift|cardio|reps?)\b/,
    list: [
      [
        'Fuel this workout',
        'What should I eat before and after this workout?',
        'nutrition-outline',
      ],
      ['Make it shorter', 'Can you make this workout shorter?', 'timer-outline'],
      [
        'Swap an exercise',
        'Swap one exercise in this workout for an alternative',
        'swap-horizontal-outline',
      ],
    ],
  },
  {
    id: 'biryani',
    test: /biryani/,
    list: [
      ['How much should I eat?', 'How much biryani should I eat?', 'restaurant-outline'],
      ['Make this meal lighter', 'How can I make this biryani meal lighter?', 'options-outline'],
      ['Log this meal', 'Help me estimate and log this biryani meal', 'add-circle-outline'],
    ],
  },
  {
    id: 'snack',
    test: /\b(snack|hunger|hungry|craving)/,
    list: [
      ['Show a protein snack', 'Show me a filling high-protein snack', 'nutrition-outline'],
      ['Something sweet', 'Suggest a healthy sweet snack under 150 calories', 'ice-cream-outline'],
      ['Log a snack', 'Help me estimate and log my snack', 'add-circle-outline'],
    ],
  },
  {
    id: 'water',
    test: /\b(water|hydrat\w*)\b/,
    list: [
      ['How much should I drink?', 'How much water should I drink right now?', 'water-outline'],
      ['Check my water goal', 'How am I doing against my water goal today?', 'analytics-outline'],
      ['Log a glass', 'Help me log a glass of water', 'add-circle-outline'],
    ],
  },
  {
    id: 'weight',
    test: /\b(weigh[- ]?in|weight|kg|lbs?)\b/,
    list: [
      ['Am I on track?', 'Am I on track with my weight goal?', 'analytics-outline'],
      ['Adjust my plan', 'Should I adjust my calorie plan?', 'options-outline'],
      ['Log my weight', 'Help me log my weight', 'add-circle-outline'],
    ],
  },
  {
    id: 'protein',
    test: /\bprotein\b/,
    list: [
      ['Add protein to dinner', 'How can I add more protein to dinner?', 'restaurant-outline'],
      ['Find a protein snack', 'Find me a high-protein snack', 'nutrition-outline'],
      ['Check my protein target', 'How much protein do I still need today?', 'analytics-outline'],
    ],
  },
];

/** The card type decides the topic before the words do. */
const CARD_TOPIC: Record<string, string> = {
  workout: 'workout',
  water: 'water',
  weight: 'weight',
};

const topicOf = (message: ChatMessage | undefined): string | null => {
  if (!message) return null;
  const cardType = (message.card as { type?: string } | undefined)?.type;
  if (cardType && CARD_TOPIC[cardType]) return CARD_TOPIC[cardType];
  const text = (message.text || '').toLowerCase();
  return TOPIC_CHIPS.find(topic => topic.test.test(text))?.id ?? null;
};

/** Day-state chips that apply right now, in priority order. */
const contextChips = (context: SuggestionContext): ContextualAction[] => {
  const { currentHour: hour, remainingCalories: left } = context;
  const proteinGap = (context.targetProtein ?? 0) - context.totalProtein;
  const list: ContextualAction[] = [];
  const add = (id: string, chip: Chip) => list.push(...chips(id, [chip]));

  if (context.mealsLoggedToday === 0) {
    add('first_meal', [
      'Log my first meal',
      'Help me estimate and log my first meal today',
      'add-circle-outline',
    ]);
  }
  if (hour < 11)
    add('breakfast', [
      'Plan my breakfast',
      'Plan a balanced breakfast for me',
      'restaurant-outline',
    ]);
  else if (hour < 15)
    add('lunch', ['Plan my lunch', 'Plan a balanced lunch that fits my day', 'restaurant-outline']);
  else if (hour < 18)
    add('afternoon', [
      'Find a snack under 150 kcal',
      'Find me a snack under 150 calories',
      'cafe-outline',
    ]);
  else
    add('dinner', [
      'Plan a light dinner',
      'Plan a balanced light dinner for tonight',
      'restaurant-outline',
    ]);

  if (left > 0 && left <= 550) {
    add('remaining', [
      `Use my ${left} kcal`,
      `What can I eat with ${left} calories remaining?`,
      'pie-chart-outline',
    ]);
  } else if (left <= 0) {
    add('over', [
      'Balance tomorrow',
      'I went over my calories today. How should I balance tomorrow?',
      'calendar-outline',
    ]);
  }
  if (proteinGap >= 20 && hour >= 12) {
    add('protein_gap', [
      'Check my protein target',
      'How much protein do I still need today?',
      'analytics-outline',
    ]);
  }
  if (hour >= 18)
    add('review', [
      'Review today',
      'Give me a quick review of my nutrition today',
      'analytics-outline',
    ]);
  add('workout', ['Suggest a workout', 'Suggest a workout for me today', 'barbell-outline']);
  add('week', ['How did my week go?', 'How did my week go?', 'bar-chart-outline']);
  add('biryani', [
    'Fit biryani into today',
    'Can I fit biryani into today’s calories?',
    'pie-chart-outline',
  ]);
  add('water', [
    'Check my water goal',
    'How am I doing against my water goal today?',
    'water-outline',
  ]);
  return list;
};

/**
 * Three follow-up chips for the latest reply: the first two follow what that reply was about
 * (its card, then its words, then the user's question), the rest come from the state of the day.
 * The day-state window moves with each reply, so consecutive replies don't repeat a set, and the
 * protein gap is one candidate among several rather than the default.
 */
export const getContextualActions = (
  messages: ChatMessage[],
  context: SuggestionContext
): ContextualAction[] => {
  const latestUser = [...messages].reverse().find(message => message.sender === 'user');
  const latestRia = [...messages].reverse().find(message => message.sender === 'ria');
  if (!latestUser) return FALLBACK_ACTIONS;

  const riaCount = messages.filter(m => m.sender === 'ria' && !m.isError).length;
  const topic = topicOf(latestRia) ?? topicOf(latestUser);
  const topicChips = topic ? chips(topic, TOPIC_CHIPS.find(t => t.id === topic)?.list ?? []) : [];

  const day = contextChips(context);
  const wantFromDay = 3 - Math.min(topicChips.length, 2);
  const picked: ContextualAction[] = [];
  const pickedLabels = new Set(topicChips.slice(0, 2).map(c => c.label));
  // Skip chips the topic set already shows, then take a window that moves with each reply
  const dayPool = day.filter(c => !pickedLabels.has(c.label) && !c.id.startsWith(`${topic}_`));
  const start = dayPool.length > 0 ? (Math.max(riaCount - 1, 0) * 2) % dayPool.length : 0;
  for (let i = 0; i < dayPool.length && picked.length < wantFromDay; i++) {
    picked.push(dayPool[(start + i) % dayPool.length]);
  }
  return [...topicChips.slice(0, 2), ...picked];
};
