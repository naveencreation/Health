import React from 'react';
import type { ReportTimeframe } from '@/services/insights/periodRange';
import { HydrationDetail } from './HydrationDetail';
import { MovementDetail } from './MovementDetail';
import { NutritionDetail } from './NutritionDetail';
import { BodyDetail } from './BodyDetail';

export type InsightCategory = 'eating' | 'hydration' | 'activity' | 'body';

export interface InsightCategoryDetailProps {
  category: InsightCategory;
  /** Periods back from the current one, taken from the Insights screen */
  initialPeriodOffset: number;
  /** The Insights screen's timeframe; the details page opens on the same period */
  initialTimeframe?: ReportTimeframe;
  onClose: () => void;
  /** Opens the coach tab; each page falls back to the app launcher and hides the button without one */
  onOpenCoach?: () => void;
}

/**
 * The details page of one Insights category. Each category has its own page; all of them open on the
 * period the Insights screen was showing.
 */
export const InsightCategoryDetail: React.FC<InsightCategoryDetailProps> = ({
  category,
  initialPeriodOffset,
  initialTimeframe = 'weekly',
  onClose,
  onOpenCoach,
}) => {
  if (category === 'hydration') {
    return (
      <HydrationDetail
        initialPeriodOffset={initialPeriodOffset}
        initialTimeframe={initialTimeframe}
        onClose={onClose}
        onOpenCoach={onOpenCoach}
      />
    );
  }
  if (category === 'eating') {
    return (
      <NutritionDetail
        initialPeriodOffset={initialPeriodOffset}
        initialTimeframe={initialTimeframe}
        onClose={onClose}
        onOpenCoach={onOpenCoach}
      />
    );
  }
  if (category === 'activity') {
    return (
      <MovementDetail
        initialPeriodOffset={initialPeriodOffset}
        initialTimeframe={initialTimeframe}
        onClose={onClose}
        onOpenCoach={onOpenCoach}
      />
    );
  }
  return (
    <BodyDetail
      initialPeriodOffset={initialPeriodOffset}
      initialTimeframe={initialTimeframe}
      onClose={onClose}
      onOpenCoach={onOpenCoach}
    />
  );
};
