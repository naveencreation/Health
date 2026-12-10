/**
 * Hydration rules shared by the water tracker, Insights, reminders and Nomzo.
 * Pure: the drink catalogue (names, icons) stays in features/hydration; only the factor lives here.
 */

/** Drinks that count for less than their full volume toward the water goal (by beverage id). */
const HYDRATION_FACTORS: Record<string, number> = {
  wine: 0,
  beer: 0,
  liquor: 0,
};

/** Share (0..1) of a drink's volume that counts toward the water goal. Unknown drinks count fully. */
export const getHydrationFactor = (beverageId?: string): number =>
  beverageId ? (HYDRATION_FACTORS[beverageId.toLowerCase()] ?? 1) : 1;

/** False for drinks that never count toward the water goal (alcohol). */
export const countsTowardWater = (beverageId?: string): boolean =>
  getHydrationFactor(beverageId) > 0;

/**
 * The day's water that counts toward the goal. Entries count by their drink's factor; water the
 * entries do not cover (older logs, merged totals) counts as plain water.
 */
export function effectiveWaterMl(
  log:
    { waterMl?: number; waterEntries?: { amountMl: number; beverageType?: string }[] } | undefined
): number {
  if (!log) return 0;
  const total = log.waterMl || 0;
  const entries = log.waterEntries;
  if (!entries || entries.length === 0) return total;
  let covered = 0;
  let counted = 0;
  entries.forEach(e => {
    const ml = e.amountMl || 0;
    covered += ml;
    counted += ml * getHydrationFactor(e.beverageType);
  });
  return Math.round(counted + Math.max(0, total - covered));
}
