/**
 * Extracts, validates, and builds Action Cards from Ria AI responses. The per-card builders
 * (Atwater consistency, clinical floors, clamps) live in cardBuilders.ts and are looked up in
 * cardRegistry.ts.
 */

import { DailyLog, UserGoals } from '@/types';
import { RiaCard } from '../types/ai.types';
import { extractActionBlock, findCardSpec } from './cardRegistry';

export interface ParseMessageResult {
  cleanText: string;
  card?: RiaCard;
}

export class RiaCardParser {
  /**
   * Parses raw LLM text, extracts structured action blocks, validates metrics,
   * runs duplicate detection, and returns the displayable text alongside any constructed RiaCard.
   */
  public static parseMessage(
    rawText: string,
    currentLog?: DailyLog,
    userGoals?: Partial<UserGoals>,
    now: number = Date.now()
  ): ParseMessageResult {
    if (!rawText || typeof rawText !== 'string') {
      return { cleanText: '' };
    }

    const extracted = extractActionBlock(rawText);
    if (!extracted) return { cleanText: rawText };
    const { cleanText } = extracted;

    let parsed: unknown;
    try {
      parsed = JSON.parse(extracted.json);
    } catch {
      // Malformed JSON: drop card, keep clean text
      return { cleanText };
    }

    if (!parsed || typeof parsed !== 'object') {
      return { cleanText };
    }

    const raw: Record<string, unknown> = { ...parsed };
    const actionType = String(raw.type || raw.action || '').toLowerCase();
    const card = findCardSpec(actionType)?.build(raw, { currentLog, userGoals, now });

    if (actionType === 'propose_meal_log' && !card) {
      return { cleanText: "I couldn't prepare this meal because the details need checking. Please send the food and quantity again." };
    }

    return { cleanText, card: card || undefined };
  }
}
