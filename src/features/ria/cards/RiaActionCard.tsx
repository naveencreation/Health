/**
 * Routes a Ria action card to its view by card.type. The switch is exhaustive over `RiaCard['type']`; the card registry (services/ai/cards)
 * lists the same types and a test keeps the two in step.
 */

import React from 'react';
import {
  RiaCard,
  MealCardData,
  WaterCardData,
  WeightCardData,
  SuggestionOption,
  PlanChangeCardData,
} from '@/services/ai/types/ai.types';
import { RiaMealCardView } from './RiaMealCardView';
import { RiaWaterCardView } from './RiaWaterCardView';
import { RiaWeightCardView } from './RiaWeightCardView';
import { RiaDayReviewCardView } from './RiaDayReviewCardView';
import { RiaSuggestionCardView } from './RiaSuggestionCardView';
import { RiaPlanChangeCardView } from './RiaPlanChangeCardView';
import { RiaMacroVisualizerCardView } from './RiaMacroVisualizerCardView';
import { RiaPlateDistributionCardView } from './RiaPlateDistributionCardView';
import { RiaWorkoutCardView } from './RiaWorkoutCardView';
import { CardEmbeddedContext } from './RiaCardUI';

export interface RiaActionCardProps {
  card: RiaCard;
  messageId: string;
  onConfirmMeal?: (messageId: string, data: MealCardData) => void;
  onUndoMeal?: (messageId: string, data: MealCardData) => void;
  onDismissMeal?: (messageId: string, data: MealCardData) => void;
  onConfirmWater?: (messageId: string, amountMl: number, data: WaterCardData) => void;
  onUndoWater?: (messageId: string, data: WaterCardData) => void;
  onConfirmWeight?: (messageId: string, data: WeightCardData) => void;
  onDismissWeight?: (messageId: string, data: WeightCardData) => void;
  onLogSuggestionOption?: (messageId: string, option: SuggestionOption) => void;
  onApplyPlanChange?: (messageId: string, data: PlanChangeCardData) => void;
  onDismissPlanChange?: (messageId: string, data: PlanChangeCardData) => void;
  testID?: string;
  /** Render without the card's own frame, for use inside a chat bubble. */
  embedded?: boolean;
}

export const RiaActionCard: React.FC<RiaActionCardProps> = ({ embedded = false, ...props }) => (
  <CardEmbeddedContext.Provider value={embedded}>
    <CardView {...props} />
  </CardEmbeddedContext.Provider>
);

const CardView: React.FC<Omit<RiaActionCardProps, 'embedded'>> = ({
  card,
  messageId,
  onConfirmMeal,
  onUndoMeal,
  onDismissMeal,
  onConfirmWater,
  onUndoWater,
  onConfirmWeight,
  onDismissWeight,
  onLogSuggestionOption,
  onApplyPlanChange,
  onDismissPlanChange,
  testID = 'ria-action-card',
}) => {
  switch (card.type) {
    case 'meal':
      return (
        <RiaMealCardView
          data={card.data}
          onConfirm={() => onConfirmMeal?.(messageId, card.data)}
          onUndo={() => onUndoMeal?.(messageId, card.data)}
          onDismiss={onDismissMeal ? () => onDismissMeal(messageId, card.data) : undefined}
          testID={`${testID}-meal`}
        />
      );

    case 'water':
      return (
        <RiaWaterCardView
          data={card.data}
          onConfirm={ml => onConfirmWater?.(messageId, ml, card.data)}
          onUndo={() => onUndoWater?.(messageId, card.data)}
          testID={`${testID}-water`}
        />
      );

    case 'weight':
      return (
        <RiaWeightCardView
          data={card.data}
          onConfirm={() => onConfirmWeight?.(messageId, card.data)}
          onDismiss={onDismissWeight ? () => onDismissWeight(messageId, card.data) : undefined}
          testID={`${testID}-weight`}
        />
      );

    case 'day_review':
      return <RiaDayReviewCardView data={card.data} testID={`${testID}-day-review`} />;

    case 'suggestion':
      return (
        <RiaSuggestionCardView
          data={card.data}
          onLogOption={opt => onLogSuggestionOption?.(messageId, opt)}
          testID={`${testID}-suggestion`}
        />
      );

    case 'plan_change':
      return (
        <RiaPlanChangeCardView
          data={card.data}
          onApply={() => onApplyPlanChange?.(messageId, card.data)}
          onDismiss={
            onDismissPlanChange ? () => onDismissPlanChange(messageId, card.data) : undefined
          }
          testID={`${testID}-plan-change`}
        />
      );

    case 'visual_macro_split':
      return (
        <RiaMacroVisualizerCardView data={card.data} testID={`${testID}-visual-macro-split`} />
      );

    case 'plate_distribution':
      return (
        <RiaPlateDistributionCardView data={card.data} testID={`${testID}-plate-distribution`} />
      );

    case 'workout':
      return <RiaWorkoutCardView data={card.data} testID={`${testID}-workout`} />;
  }
};
