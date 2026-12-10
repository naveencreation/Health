/**
 * One question and Nomzo answer per action card type, plus a few extra card states.
 * Used by the card gallery test to check every card renders inside the chat bubble.
 */

import type { ChatMessage, RiaCard } from '@/services/ai/types/ai.types';

const TS = '2026-12-10T09:00:00.000Z';

type GalleryEntry = { question: string; answer: string; card: RiaCard; label: string };

export const CARD_GALLERY: readonly GalleryEntry[] = [
  {
    label: 'meal (proposed)',
    question: 'I had 2 rotis and a katori of dal for lunch',
    answer: 'Nice, a solid lunch. Here is what I counted — tap Log to add it.',
    card: {
      type: 'meal',
      data: {
        slot: 'lunch',
        state: 'proposed',
        assumption: '1 katori ≈ 150 g',
        items: [
          {
            name: 'Roti',
            qty: 2,
            unit: 'piece',
            kcal: 240,
            protein: 8,
            carbs: 44,
            fat: 4,
            source: 'catalog',
          },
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
    label: 'meal (duplicate warning)',
    question: 'Log the same lunch again',
    answer: 'You just logged this — double-check before adding it twice.',
    card: {
      type: 'meal',
      data: {
        slot: 'lunch',
        state: 'proposed',
        duplicateWarning: 'You logged this 4m ago. Add again?',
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
    label: 'suggestion',
    question: 'Suggest a high-protein snack',
    answer: 'Here are three snacks with good protein for the calories.',
    card: {
      type: 'suggestion',
      data: {
        options: [
          {
            name: 'Greek yogurt',
            kcal: 120,
            protein: 12,
            carbs: 8,
            fat: 3,
            portion: '1 cup',
            tag: 'Quick',
          },
          { name: 'Boiled eggs', kcal: 155, protein: 13, carbs: 1, fat: 11, portion: '2 eggs' },
          { name: 'Roasted chana', kcal: 180, protein: 10, carbs: 28, fat: 3, portion: '50 g' },
        ],
      },
    },
  },
  {
    label: 'water (proposed)',
    question: 'I drank a glass of water',
    answer: 'Good habit! Want me to add it?',
    card: { type: 'water', data: { amountMl: 250, state: 'proposed' } },
  },
  {
    label: 'water (dismissed)',
    question: 'Actually skip that water',
    answer: 'No problem, I left it out.',
    card: { type: 'water', data: { amountMl: 500, state: 'dismissed' } },
  },
  {
    label: 'weight',
    question: 'I weighed 72.4 kg this morning',
    answer: 'Down 0.4 kg from last time — steady progress.',
    card: {
      type: 'weight',
      data: { weightKg: 72.4, previousWeightKg: 72.8, deltaKg: -0.4, state: 'proposed' },
    },
  },
  {
    label: 'weight (sanity check)',
    question: 'I am 68 kg today',
    answer: 'That is a big jump from yesterday. Is it right?',
    card: {
      type: 'weight',
      data: {
        weightKg: 68,
        previousWeightKg: 72.4,
        deltaKg: -4.4,
        needsSanityConfirm: true,
        state: 'proposed',
      },
    },
  },
  {
    label: 'day_review',
    question: 'How did I do today?',
    answer: 'Here is your day at a glance.',
    card: {
      type: 'day_review',
      data: {
        caloriesConsumed: 1640,
        calorieTarget: 1900,
        proteinConsumed: 96,
        proteinTarget: 120,
        carbsConsumed: 190,
        carbsTarget: 220,
        fatConsumed: 52,
        fatTarget: 60,
        win: 'You hit your protein at breakfast and lunch.',
        focus: 'Add a protein snack in the evening.',
      },
    },
  },
  {
    label: 'plan_change',
    question: 'My weight loss has stalled, change my plan',
    answer: 'A small trim should restart progress without making you hungry.',
    card: {
      type: 'plan_change',
      data: {
        calories: 1750,
        protein: 120,
        carbs: 180,
        fat: 55,
        currentCalories: 1900,
        currentProtein: 110,
        currentCarbs: 210,
        currentFat: 60,
        reason: 'Two weeks without change at the current target.',
        state: 'proposed',
      },
    },
  },
  {
    label: 'visual_macro_split',
    question: 'Show my macro split for today',
    answer: 'Here is how your calories split across macros.',
    card: {
      type: 'visual_macro_split',
      data: {
        title: 'Today so far',
        subtitle: '1,640 of 1,900 kcal',
        totalKcal: 1640,
        targetKcal: 1900,
        proteinGrams: 96,
        targetProteinGrams: 120,
        carbsGrams: 190,
        targetCarbsGrams: 220,
        fatGrams: 52,
        targetFatGrams: 60,
        insight: 'Protein is a little low — the rest is on track.',
      },
    },
  },
  {
    label: 'plate_distribution',
    question: 'Is my dinner plate balanced?',
    answer: 'Pretty balanced! One small tweak below.',
    card: {
      type: 'plate_distribution',
      data: {
        mealName: 'Rice, chicken curry and salad',
        slot: 'dinner',
        proteinPct: 30,
        carbsPct: 40,
        veggiesPct: 20,
        fatsPct: 10,
        totalKcal: 620,
        balanceScore: 78,
        recommendation: 'Swap a third of the rice for more salad.',
      },
    },
  },
  {
    label: 'workout',
    question: 'Give me a quick full body workout',
    answer: 'Here is a 30-minute full body session.',
    card: {
      type: 'workout',
      data: {
        id: 'gallery_workout',
        title: 'Full Body Quick Session',
        estMinutes: 30,
        state: 'proposed',
        exercises: [
          { exerciseId: 'goblet_squat', name: 'Goblet squat', sets: 3, reps: '10-12', restSec: 60 },
          { exerciseId: 'push_up', name: 'Push-up', sets: 3, reps: '8-12', restSec: 60 },
          { exerciseId: 'plank', name: 'Plank', sets: 3, reps: '30-45 sec', restSec: 45 },
        ],
      },
    },
  },
];

/** The gallery as a chat transcript: question, then Nomzo's answer with its card. */
export const cardGalleryMessages = (): ChatMessage[] =>
  CARD_GALLERY.flatMap((entry, i) => [
    { id: `gallery_q_${i}`, sender: 'user' as const, text: entry.question, timestamp: TS },
    {
      id: `gallery_a_${i}`,
      sender: 'ria' as const,
      text: entry.answer,
      timestamp: TS,
      card: entry.card,
    },
  ]);
