/** Per-day shapes produced by nutritionAnalytics and consumed by the Insights metric series. */

export interface DayCalorieIntakeData {
  dateStr: string;
  dayNum: number | string;
  dayName: string;
  calories: number;
  goalCalories: number;
  burnedCalories?: number;
}

export interface DayMacroRatioData {
  dateStr: string;
  dayNum: number | string;
  dayName: string;
  carbsPct?: number;
  proteinPct?: number;
  fatPct?: number;
  carbsGrams?: number;
  proteinGrams?: number;
  fatGrams?: number;
  fiberGrams?: number;
  carbs?: number;
  protein?: number;
  fat?: number;
  fiber?: number;
}
