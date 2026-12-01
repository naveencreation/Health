/**
 * How an action card changes when the user acts on it. Pure: the chat applies the result to the
 * message and saves it, so a card that was logged is never offered again after a reload.
 */

import type { RiaCard } from '@/services/ai/types/ai.types';
import { AI_CONFIG } from '@/services/ai/config/AIConfig';

export type CardEvent =
  | { type: 'mealLogged'; entryIds: string[]; entryDate?: string; at: number }
  | { type: 'mealUndone' }
  | { type: 'waterLogged'; at: number; entryId?: string; entryDate?: string }
  | { type: 'waterUndone' }
  | { type: 'weightLogged'; at: number }
  | { type: 'planApplied' }
  | { type: 'optionLogged'; name: string }
  | { type: 'dismissed' };

/** Returns the card after the event, or the same card when the event does not apply to it. */
export function applyCardEvent(card: RiaCard, event: CardEvent): RiaCard {
  switch (event.type) {
    case 'mealLogged':
      return card.type === 'meal'
        ? {
            type: 'meal',
            data: {
              ...card.data,
              state: 'logged',
              loggedAt: event.at,
              undoUntil: event.at + AI_CONFIG.CARDS.UNDO_WINDOW_MS,
              entryIds: event.entryIds,
              entryDate: event.entryDate,
            },
          }
        : card;

    case 'mealUndone':
      return card.type === 'meal'
        ? {
            type: 'meal',
            data: {
              ...card.data,
              state: 'proposed',
              loggedAt: undefined,
              undoUntil: undefined,
              entryIds: undefined,
              entryDate: undefined,
            },
          }
        : card;

    case 'waterLogged':
      return card.type === 'water'
        ? {
            type: 'water',
            data: {
              ...card.data,
              state: 'logged',
              loggedAt: event.at,
              entryId: event.entryId,
              entryDate: event.entryDate,
              undoUntil: event.at + AI_CONFIG.CARDS.UNDO_WINDOW_MS,
            },
          }
        : card;

    case 'waterUndone':
      return card.type === 'water'
        ? {
            type: 'water',
            data: { ...card.data, state: 'proposed', loggedAt: undefined, undoUntil: undefined, entryId: undefined, entryDate: undefined },
          }
        : card;

    case 'weightLogged':
      return card.type === 'weight'
        ? { type: 'weight', data: { ...card.data, state: 'logged', loggedAt: event.at } }
        : card;

    case 'planApplied':
      return card.type === 'plan_change'
        ? { type: 'plan_change', data: { ...card.data, state: 'applied' } }
        : card;

    case 'optionLogged':
      return card.type === 'suggestion'
        ? {
            type: 'suggestion',
            data: {
              ...card.data,
              loggedOptions: [...(card.data.loggedOptions ?? []), event.name],
            },
          }
        : card;

    case 'dismissed':
      switch (card.type) {
        case 'meal':
          return { type: 'meal', data: { ...card.data, state: 'dismissed' } };
        case 'weight':
          return { type: 'weight', data: { ...card.data, state: 'dismissed' } };
        case 'plan_change':
          return { type: 'plan_change', data: { ...card.data, state: 'dismissed' } };
        default:
          return card;
      }
  }
}
