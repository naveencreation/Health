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

/** Follow-ups for each topic a reply can be about, most useful first. */
const TOPIC_CHIPS: Record<string, Chip[]> = {
  workout: [
    ['Fuel this workout', 'What should I eat before and after this workout?', 'nutrition-outline'],
    ['Make it shorter', 'Can you make this workout shorter?', 'timer-outline'],
    [
      'Swap an exercise',
      'Swap one exercise in this workout for an alternative',
      'swap-horizontal-outline',
    ],
    ['Make it easier', 'Make this workout easier for a beginner', 'trending-down-outline'],
    ['Add a warm-up', 'Add a short warm-up to this workout', 'flame-outline'],
  ],
  meal_logged: [
    [
      'What should I eat next?',
      'Based on what I have eaten so far, what should my next meal be?',
      'restaurant-outline',
    ],
    ['Add a side', 'Suggest a side dish that goes with this meal', 'add-circle-outline'],
    ['How did this meal fit?', 'How does this meal fit my goals today?', 'analytics-outline'],
    [
      'Make it lighter next time',
      'How could I make this meal lighter next time?',
      'options-outline',
    ],
  ],
  meal_proposed: [
    ['Smaller portion', 'Make this a smaller portion', 'remove-circle-outline'],
    ['Higher protein version', 'Make this meal higher in protein', 'nutrition-outline'],
    ['Something else', 'Suggest a different option instead', 'swap-horizontal-outline'],
  ],
  meal_ideas: [
    ['More like these', 'Give me a few more options like these', 'refresh-outline'],
    ['Higher protein options', 'Show me higher-protein options instead', 'nutrition-outline'],
    ['Something quick', 'Suggest something I can make in 10 minutes', 'timer-outline'],
    ['Vegetarian options', 'Show me vegetarian options', 'leaf-outline'],
  ],
  snack: [
    ['Show a protein snack', 'Show me a filling high-protein snack', 'nutrition-outline'],
    ['Something sweet', 'Suggest a healthy sweet snack under 150 calories', 'ice-cream-outline'],
    ['Something savoury', 'Suggest a savoury snack under 150 calories', 'pizza-outline'],
    ['Log a snack', 'Help me estimate and log my snack', 'add-circle-outline'],
  ],
  biryani: [
    ['How much should I eat?', 'How much biryani should I eat?', 'restaurant-outline'],
    ['Make this meal lighter', 'How can I make this biryani meal lighter?', 'options-outline'],
    ['Log this meal', 'Help me estimate and log this biryani meal', 'add-circle-outline'],
  ],
  water: [
    ['How much should I drink?', 'How much water should I drink right now?', 'water-outline'],
    ['Check my water goal', 'How am I doing against my water goal today?', 'analytics-outline'],
    ['Log a glass', 'Help me log a glass of water', 'add-circle-outline'],
  ],
  weight: [
    ['Am I on track?', 'Am I on track with my weight goal?', 'analytics-outline'],
    ['Adjust my plan', 'Should I adjust my calorie plan?', 'options-outline'],
    ['Log my weight', 'Help me log my weight', 'add-circle-outline'],
  ],
  protein: [
    ['Add protein to dinner', 'How can I add more protein to dinner?', 'restaurant-outline'],
    ['Find a protein snack', 'Find me a high-protein snack', 'nutrition-outline'],
    ['Check my protein target', 'How much protein do I still need today?', 'analytics-outline'],
  ],
  review: [
    ['Plan tomorrow', 'Help me plan tomorrow based on today', 'calendar-outline'],
    ['What went well?', 'What went well today?', 'thumbs-up-outline'],
    [
      'Fix my weakest macro',
      'Which macro was furthest off today and how do I fix it?',
      'construct-outline',
    ],
  ],
  plan: [
    ['Why this target?', 'Why did you suggest this calorie target?', 'help-circle-outline'],
    ['Show a sample day', 'Show me a sample day of meals for this plan', 'restaurant-outline'],
    ['Keep my current plan', 'I would rather keep my current plan', 'close-circle-outline'],
  ],
  macros: [
    ['Turn this into a meal', 'Turn this split into a meal I can cook', 'restaurant-outline'],
    ['Show a plate example', 'Show me an example plate for this split', 'pie-chart-outline'],
    ['Hit my protein', 'How do I hit my protein with this split?', 'nutrition-outline'],
  ],
};

/** Words that point at a topic when the reply has no card. Counted, not first-match. */
const TOPIC_WORDS: [topic: string, words: RegExp][] = [
  ['workout', /\b(workouts?|exercises?|training|gym|squats?|cardio|reps?|sets? of)\b/g],
  ['meal_ideas', /\b(breakfast|lunch|dinner|recipes?|meal ideas?|ideas)\b/g],
  ['snack', /\b(snacks?|snacking|craving|hungry|hunger)\b/g],
  ['biryani', /\bbiryani\b/g],
  ['water', /\b(water|hydrat\w*)\b/g],
  ['weight', /\b(weigh[- ]?ins?|weight goal|my weight|kg|lbs?)\b/g],
  ['protein', /\bprotein\b/g],
];

const countMatches = (text: string, words: RegExp) => (text.match(words) ?? []).length;

const topicFromCard = (message: ChatMessage | undefined): string | null => {
  const card = message?.card as { type?: string; data?: { state?: string } } | undefined;
  switch (card?.type) {
    case 'meal':
      return card.data?.state === 'logged' ? 'meal_logged' : 'meal_proposed';
    case 'suggestion':
      return 'meal_ideas';
    case 'day_review':
      return 'review';
    case 'plan_change':
      return 'plan';
    case 'visual_macro_split':
    case 'plate_distribution':
      return 'macros';
    case 'workout':
    case 'water':
    case 'weight':
      return card.type;
    default:
      return null;
  }
};

/**
 * The topic the words are most about. The user's question counts double (it is their intent;
 * a reply mentions many things in passing). Ties go to the earlier, more specific topic.
 */
const topicFromWords = (userText: string, replyText: string): string | null => {
  const user = userText.toLowerCase();
  const reply = replyText.toLowerCase();
  let best: string | null = null;
  let bestScore = 0;
  for (const [topic, words] of TOPIC_WORDS) {
    const score = countMatches(user, words) * 2 + countMatches(reply, words);
    if (score > bestScore) {
      best = topic;
      bestScore = score;
    }
  }
  return best;
};

/** Day-state chips that apply right now, most relevant first. */
const dayChips = (context: SuggestionContext): ContextualAction[] => {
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
  return list;
};

const normalise = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** Puts the chips the previous reply showed last, keeping the order otherwise. */
const freshFirst = (list: ContextualAction[], shownBefore: Set<string>) => [
  ...list.filter(c => !shownBefore.has(c.label)),
  ...list.filter(c => shownBefore.has(c.label)),
];

const isReply = (m: ChatMessage) => m.sender === 'ria' && !m.isError;

const pick = (
  messages: ChatMessage[],
  context: SuggestionContext,
  shownBefore: Set<string>
): ContextualAction[] => {
  const latestUser = [...messages].reverse().find(m => m.sender === 'user');
  if (!latestUser) return FALLBACK_ACTIONS;
  const latestReply = [...messages].reverse().find(isReply);

  const topic =
    topicFromCard(latestReply) ?? topicFromWords(latestUser.text ?? '', latestReply?.text ?? '');

  // Never offer what the user already asked in this conversation
  const asked = new Set(
    messages.filter(m => m.sender === 'user').map(m => normalise(m.text ?? ''))
  );
  const notAsked = (c: ContextualAction) => !asked.has(normalise(c.prompt));

  const topicPool = topic ? chips(topic, TOPIC_CHIPS[topic] ?? []).filter(notAsked) : [];
  const fromTopic = freshFirst(topicPool, shownBefore).slice(0, 2);

  const taken = new Set(fromTopic.map(c => c.label));
  const dayPool = dayChips(context).filter(c => notAsked(c) && !taken.has(c.label));
  const fromDay = freshFirst(dayPool, shownBefore).slice(0, 3 - fromTopic.length);

  return [...fromTopic, ...fromDay];
};

/**
 * Up to three follow-up chips for the latest reply. The first two follow what the reply was
 * about: its card, else the words of the exchange. The rest come from the state of the day, most
 * relevant first. Chips the user already asked are never offered again, and chips the previous
 * reply showed move to the back, so consecutive replies don't repeat the same set.
 */
export const getContextualActions = (
  messages: ChatMessage[],
  context: SuggestionContext
): ContextualAction[] => {
  // Replay the conversation reply by reply from the start, so each step knows exactly what the
  // one before it offered (a cheap pass: a few string checks per reply)
  const replyIndexes = messages.flatMap((m, i) => (isReply(m) ? [i] : []));
  let shownBefore = new Set<string>();
  for (const index of replyIndexes.slice(0, -1)) {
    shownBefore = new Set(
      pick(messages.slice(0, index + 1), context, shownBefore).map(c => c.label)
    );
  }
  return pick(messages, context, shownBefore);
};
