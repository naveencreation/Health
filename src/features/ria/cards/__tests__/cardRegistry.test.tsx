import React from 'react';
jest.mock('@/features/training/hooks/useTraining', () => ({ useOptionalTraining: () => null }));
jest.mock('@/features/training/hooks/useTrainingSession', () => ({
  useOptionalTrainingSession: () => null,
}));
import { render } from '@testing-library/react-native';
import {
  RIA_ACTION_NAMES,
  RIA_CARD_SPECS,
  buildCardPromptSection,
  extractActionBlock,
  stripActionBlock,
} from '@/services/ai/cards/cardRegistry';
import { RiaCardParser } from '@/services/ai/cards/RiaCardParser';
import { NutritionContextBuilder } from '@/services/ai/context/NutritionContextBuilder';
import type { UserNutritionContext } from '@/services/ai/types/ai.types';
import { RiaActionCard } from '../RiaActionCard';

jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('expo-image', () => ({ Image: () => null }));

// A minimal valid payload for every action
const SAMPLE: Record<string, Record<string, unknown>> = {
  propose_meal_log: {
    slot: 'lunch',
    items: [{ name: 'Dal', qty: 1, unit: 'katori', kcal: 150, protein: 9, carbs: 20, fat: 4 }],
  },
  suggest_meals: { options: [{ name: 'Yogurt', kcal: 120, protein: 12, carbs: 8, fat: 3 }] },
  visual_macro_split: { proteinGrams: 100, carbsGrams: 150, fatGrams: 40 },
  plate_distribution: {
    mealName: 'Plate',
    proteinPct: 30,
    carbsPct: 35,
    veggiesPct: 25,
    fatsPct: 10,
  },
  day_review: { win: 'Logged everything', focus: 'More protein' },
  propose_plan_change: { calories: 1900, protein: 120, carbs: 200, fat: 60, reason: 'plateau' },
  propose_water: { amountMl: 250 },
  propose_weight: { weightKg: 70 },
  propose_workout: {
    title: 'Upper Push',
    estMinutes: 35,
    exercises: [
      { exerciseId: 'bench-press', name: 'Bench Press', sets: 3, reps: '8-10', restSec: 120 },
    ],
  },
};

const goals = {
  dailyCalorieBudget: 2000,
  targetProtein: 120,
  targetCarbs: 220,
  targetFat: 65,
  currentWeightKg: 70,
  age: 30,
  gender: 'male',
};

const context: UserNutritionContext = {
  name: 'Asha',
  riaTone: 'supportive',
  dailyCalorieBudget: 2000,
  remainingCalories: 1000,
  consumedCalories: 1000,
  targetProtein: 120,
  consumedProtein: 50,
  targetCarbs: 220,
  consumedCarbs: 100,
  targetFat: 65,
  consumedFat: 30,
  targetWaterMl: 2500,
  consumedWaterMl: 500,
  stepGoal: 8000,
  currentSteps: 3000,
  loggedMealsToday: [],
};

describe('Ria card registry', () => {
  it('has one row per action name and per card type', () => {
    expect(new Set(RIA_ACTION_NAMES).size).toBe(RIA_CARD_SPECS.length);
    expect(new Set(RIA_CARD_SPECS.map(s => s.cardType)).size).toBe(RIA_CARD_SPECS.length);
  });

  it('has a sample for every action (so the checks below cover the whole table)', () => {
    expect(Object.keys(SAMPLE).sort()).toEqual([...RIA_ACTION_NAMES].sort());
  });

  describe.each(RIA_CARD_SPECS)('$action', spec => {
    it('builds a card of its declared type through the parser', () => {
      const raw = `Here you go\n\`\`\`ria_action\n${JSON.stringify({
        type: spec.action,
        ...SAMPLE[spec.action],
      })}\n\`\`\``;
      const parsed = RiaCardParser.parseMessage(raw, undefined, goals);
      expect(parsed.cleanText).toBe('Here you go');
      expect(parsed.card?.type).toBe(spec.cardType);
    });

    it('is taught to the model in the system prompt', () => {
      const prompt = NutritionContextBuilder.buildSystemInstruction(context);
      expect(prompt).toContain(`"type": "${spec.action}"`);
      expect(buildCardPromptSection()).toContain(spec.promptTitle);
    });

    it('has a view that renders it', async () => {
      const raw = JSON.stringify({ type: spec.action, ...SAMPLE[spec.action] });
      const card = RiaCardParser.parseMessage(
        `\`\`\`ria_action\n${raw}\n\`\`\``,
        undefined,
        goals
      ).card;
      expect(card).toBeDefined();
      const screen = await render(<RiaActionCard card={card!} messageId="m1" />);
      expect(screen.toJSON()).not.toBeNull();
    });
  });
});

describe('action block extraction', () => {
  const json = '{"type":"propose_water","amountMl":250}';

  it('finds a ria_action fence and removes it from the text', () => {
    expect(extractActionBlock(`Drink up\n\`\`\`ria_action\n${json}\n\`\`\``)).toEqual({
      json,
      cleanText: 'Drink up',
    });
  });

  it('accepts the json:ria_action spelling', () => {
    expect(extractActionBlock(`\`\`\`json:ria_action\n${json}\n\`\`\``)?.json).toBe(json);
  });

  it('accepts a plain json fence only when it names a known action', () => {
    expect(extractActionBlock(`\`\`\`json\n${json}\n\`\`\``)?.json).toBe(json);
    expect(extractActionBlock('```json\n{"type":"launch_rocket"}\n```')).toBeNull();
  });

  it('treats a block cut off mid-stream as a block (hidden while streaming)', () => {
    const partial = 'Working on it\n```ria_action\n{"type":"propose_wa';
    expect(stripActionBlock(partial)).toBe('Working on it');
    expect(RiaCardParser.parseMessage(partial)).toEqual({ cleanText: 'Working on it' });
  });

  it('hides a partially streamed action fence, including the plain json fallback', () => {
    expect(stripActionBlock('Working\n```r')).toBe('Working');
    expect(stripActionBlock('Working\n```json\n{"type":"propose_wa')).toBe('Working');
    expect(stripActionBlock(`Working\n\`\`\`json\n${json}\n\`\`\``)).toBe('Working');
  });

  it('retains complete unrelated json blocks', () => {
    const ordinary = 'Example\n```json\n{"type":"example"}\n```';
    expect(stripActionBlock(ordinary)).toBe(ordinary);
  });

  it('returns null for text without a block', () => {
    expect(extractActionBlock('Just a chat reply')).toBeNull();
  });
});
