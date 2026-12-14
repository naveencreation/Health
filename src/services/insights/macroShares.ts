import { ATWATER } from '@/services/domain/nutritionMath';

export interface MacroShare {
  grams: number;
  kcal: number;
  /** Fraction of macro energy, 0 to 1 */
  share: number;
}

export interface MacroShares {
  protein: MacroShare;
  carbs: MacroShare;
  fat: MacroShare;
  totalKcal: number;
}

/** Each macro's share of the energy in the averaged grams (Atwater factors). Null when no macros. */
export function macroShares(
  macroAvg: { protein: number; carbs: number; fat: number } | null | undefined
): MacroShares | null {
  if (!macroAvg) return null;
  const protein = Math.max(0, macroAvg.protein) * ATWATER.protein;
  const carbs = Math.max(0, macroAvg.carbs) * ATWATER.carbs;
  const fat = Math.max(0, macroAvg.fat) * ATWATER.fat;
  const totalKcal = protein + carbs + fat;
  if (!(totalKcal > 0)) return null;
  const make = (grams: number, kcal: number): MacroShare => ({
    grams,
    kcal,
    share: kcal / totalKcal,
  });
  return {
    protein: make(macroAvg.protein, protein),
    carbs: make(macroAvg.carbs, carbs),
    fat: make(macroAvg.fat, fat),
    totalKcal,
  };
}
