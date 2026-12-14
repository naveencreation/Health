import type { BarStyle, BarView } from '@/services/insights/overviewChart';
import { SHORT_MONTHS } from '@/utils/dateUtils';

export const MONTH_AXIS: string[] = [...SHORT_MONTHS];

/** The half-width charts of Everyday balance (nutrition has a target zone, hydration only a line). */
export const YEAR_NUTRITION_VIEW: BarView = {
  width: 156,
  height: 88,
  baseline: 71,
  top: 12.8,
  labelY: 85,
};
export const YEAR_HYDRATION_VIEW: BarView = { ...YEAR_NUTRITION_VIEW, top: 16.54 };
export const YEAR_NARROW_STYLE: BarStyle = { widthRatio: 0.58, maxWidth: 20, rx: 2 };

/** The full-width steps and training charts. */
export const YEAR_WIDE_VIEW: BarView = {
  width: 340,
  height: 104,
  baseline: 87,
  top: 18.25,
  labelY: 101,
};
export const YEAR_WIDE_STYLE: BarStyle = { widthRatio: 0.65, maxWidth: 30, rx: 3 };

/** The narrow charts label only these months so the axis stays readable. */
export const NARROW_AXIS_MONTHS = [0, 3, 6, 9, 11];

/** The Month nutrition chart: one bar per calendar week. */
export const MONTH_CHUNK_VIEW: BarView = {
  width: 140,
  height: 78,
  baseline: 62,
  top: 9,
  labelY: 75,
};
export const MONTH_CHUNK_STYLE: BarStyle = { widthRatio: 0.57, maxWidth: 16, rx: 3 };
