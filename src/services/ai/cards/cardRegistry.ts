/**
 * The one table of Ria action cards. The parser looks actions up here, the system prompt is
 * generated from it, and the card view table in features/ria is checked against it by a test.
 * To add a card: add a type to `RiaCard`, a builder in cardBuilders.ts, a row below and a view.
 */

import type { RiaCard } from '../types/ai.types';
import {
  buildDayReviewCard,
  buildMealCard,
  buildPlanChangeCard,
  buildPlateDistributionCard,
  buildSuggestionCard,
  buildVisualMacroSplitCard,
  buildWaterCard,
  buildWeightCard,
  buildWorkoutCard,
  CardBuildContext,
  RawAction,
} from './cardBuilders';

export interface RiaCardSpec {
  /** The `type` the model puts in its `ria_action` JSON */
  action: string;
  /** The `RiaCard['type']` the builder produces */
  cardType: RiaCard['type'];
  /** Heading of this card's entry in the system prompt */
  promptTitle: string;
  /** The JSON example shown to the model */
  promptExample: string;
  /** Extra line after the example */
  promptNote?: string;
  build: (data: RawAction, ctx: CardBuildContext) => RiaCard | null;
}

export const RIA_CARD_SPECS: readonly RiaCardSpec[] = [
  {
    action: 'propose_meal_log',
    cardType: 'meal',
    promptTitle: 'Propose Meal Log (when user asks to log a meal)',
    promptExample: `{
  "type": "propose_meal_log",
  "slot": "breakfast" | "lunch" | "dinner" | "snack",
  "items": [
    { "name": "Food Name", "qty": 1, "unit": "serving", "kcal": 250, "protein": 12, "carbs": 30, "fat": 8 }
  ],
  "assumption": "Optional note"
}`,
    promptNote:
      "  Preserve the user's stated quantity and unit (e.g. 400 ml uses qty 400 and unit ml). Each item's kcal, protein, carbs and fat are totals for its qty (e.g. 2 roti = 240 kcal), not per unit.",
    build: buildMealCard,
  },
  {
    action: 'suggest_meals',
    cardType: 'suggestion',
    promptTitle: 'Suggest Meals',
    promptExample: `{
  "type": "suggest_meals",
  "options": [
    { "name": "Option Name", "kcal": 350, "protein": 24, "carbs": 30, "fat": 10, "tag": "High Protein" }
  ]
}`,
    build: data => buildSuggestionCard(data),
  },
  {
    action: 'visual_macro_split',
    cardType: 'visual_macro_split',
    promptTitle: 'Visual Macro Split',
    promptExample: `{
  "type": "visual_macro_split",
  "title": "Macronutrient Split",
  "proteinGrams": 120,
  "carbsGrams": 180,
  "fatGrams": 50,
  "insight": "Protein is on track"
}`,
    build: buildVisualMacroSplitCard,
  },
  {
    action: 'plate_distribution',
    cardType: 'plate_distribution',
    promptTitle: 'Balanced Plate Distribution',
    promptExample: `{
  "type": "plate_distribution",
  "mealName": "Healthy Lunch Plate",
  "proteinPct": 30,
  "carbsPct": 35,
  "veggiesPct": 25,
  "fatsPct": 10,
  "totalKcal": 520,
  "balanceScore": 88,
  "recommendation": "Great fiber and protein balance"
}`,
    build: buildPlateDistributionCard,
  },
  {
    action: 'day_review',
    cardType: 'day_review',
    promptTitle: 'Day Review (when the user asks how their day went)',
    promptExample: `{
  "type": "day_review",
  "win": "Hit your protein target",
  "focus": "Add a vegetable-rich dinner"
}`,
    promptNote: '  The app fills in the totals and targets; write only "win" and "focus".',
    build: buildDayReviewCard,
  },
  {
    action: 'propose_plan_change',
    cardType: 'plan_change',
    promptTitle: 'Propose Plan Change (when adjusting targets or breaking plateaus)',
    promptExample: `{
  "type": "propose_plan_change",
  "calories": 1700,
  "protein": 130,
  "carbs": 180,
  "fat": 50,
  "reason": "Adaptive adjustment to break 10-day plateau"
}`,
    build: buildPlanChangeCard,
  },
  {
    action: 'propose_water',
    cardType: 'water',
    promptTitle: 'Propose Water',
    promptExample: '{ "type": "propose_water", "amountMl": 250 }',
    build: data => buildWaterCard(data),
  },
  {
    action: 'propose_weight',
    cardType: 'weight',
    promptTitle: 'Propose Weight',
    promptExample: '{ "type": "propose_weight", "weightKg": 70.5 }',
    build: buildWeightCard,
  },
  {
    action: 'propose_workout',
    cardType: 'workout',
    promptTitle: 'Propose Strength Workout (when user asks for a gym routine or training session)',
    promptExample: `{
  "type": "propose_workout",
  "title": "Upper Push (40 min)",
  "estMinutes": 40,
  "exercises": [
    { "exerciseId": "bench-press", "name": "Bench Press", "sets": 3, "reps": "8-10", "restSec": 120 }
  ]
}`,
    build: data => buildWorkoutCard(data),
  },
];

export const RIA_ACTION_NAMES: readonly string[] = RIA_CARD_SPECS.map(spec => spec.action);

export function findCardSpec(action: string): RiaCardSpec | undefined {
  return RIA_CARD_SPECS.find(spec => spec.action === action);
}

/** The card list for the system prompt, generated from the table above. */
export function buildCardPromptSection(): string {
  return RIA_CARD_SPECS.map(spec => {
    const block = `\`\`\`ria_action\n${spec.promptExample}\n\`\`\``;
    return `• ${spec.promptTitle}:\n${block}${spec.promptNote ? `\n${spec.promptNote}` : ''}`;
  }).join('\n\n');
}

// An action block as the model writes it. Streaming text may not have its closing fence yet, so
// the end of the string also closes a block; the parser rejects such a block as malformed JSON.
const ACTION_FENCE = /```(?:ria_action|json:ria_action)\s*([\s\S]*?)(?:```|$)/i;

// Models sometimes use a plain ```json fence; only one that names a known action counts
const FALLBACK_FENCE = new RegExp(
  '```json\\s*(\\{[\\s\\S]*?"(?:type|action)"\\s*:\\s*"(?:' +
    RIA_ACTION_NAMES.join('|') +
    ')"[\\s\\S]*?\\})\\s*```',
  'i'
);

export interface ExtractedAction {
  /** The raw JSON text of the block */
  json: string;
  /** The reply with the block removed */
  cleanText: string;
}

/** Pulls the first action block out of a reply, or null when it has none. */
export function extractActionBlock(rawText: string): ExtractedAction | null {
  const match = ACTION_FENCE.exec(rawText) ?? FALLBACK_FENCE.exec(rawText);
  if (!match) return null;
  return { json: match[1].trim(), cleanText: rawText.replace(match[0], '').trim() };
}

/** For live streaming text: hides a (possibly unfinished) action block. */
export function stripActionBlock(text: string): string {
  const cleaned = text.replace(ACTION_FENCE, '').replace(FALLBACK_FENCE, '');
  // Hold an unfinished fence while its language and JSON action are still arriving.
  // A completed, unrelated code block remains visible as ordinary message content.
  const fence = cleaned.lastIndexOf('```');
  if (fence >= 0) {
    const fenceCount = (cleaned.match(/```/g) || []).length;
    if (fenceCount % 2 === 1) {
      const tail = cleaned.slice(fence + 3);
      const header = tail.split(/\s/, 1)[0].toLowerCase();
      const possibleActionHeader = ['ria_action', 'json:ria_action', 'json'].some(name =>
        name.startsWith(header)
      );
      if (possibleActionHeader || (header === 'json' && !/```/.test(tail))) {
        return cleaned.slice(0, fence).trim();
      }
    }
  }
  // Do not flash a partial opening fence between streamed chunks.
  return (cleaned.endsWith('```') ? cleaned : cleaned.replace(/`{1,2}$/, '')).trim();
}
