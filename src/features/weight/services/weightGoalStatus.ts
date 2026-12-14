export interface WeightGoalStatus {
  goalReached: boolean;
  /** Distance still to go in the goal direction, 0.1 kg precision; 0 when reached */
  toGoKg: number;
  /** How far beyond the target in the goal direction, 0.1 kg precision; 0 when not reached */
  pastGoalKg: number;
  /** current - start, rounded to 0.1 kg */
  totalChangeKg: number;
  /** True when totalChangeKg moves toward the target (false at 0) */
  changeTowardGoal: boolean;
}

const round1 = (n: number): number => Math.round(n * 10) / 10;

/**
 * True when a weight change moves toward the target: a loss goal (start > target) wants a negative
 * change, a gain goal (start < target) a positive one. False for no change and for maintain goals.
 */
export function changeIsTowardGoal(startKg: number, targetKg: number, changeKg: number): boolean {
  if (changeKg === 0) return false;
  if (startKg > targetKg) return changeKg < 0;
  if (startKg < targetKg) return changeKg > 0;
  return false;
}

/**
 * Goal state from start, current and target weight. start > target is a loss goal,
 * start < target a gain goal, and equal means maintain (reached within 0.05 kg).
 */
export function weightGoalStatus(
  startKg: number,
  currentKg: number,
  targetKg: number
): WeightGoalStatus {
  const totalChangeKg = round1(currentKg - startKg) || 0;

  let goalReached: boolean;
  let remaining: number;
  let direction: -1 | 0 | 1;

  if (startKg > targetKg) {
    direction = -1;
    goalReached = currentKg <= targetKg;
    remaining = currentKg - targetKg;
  } else if (startKg < targetKg) {
    direction = 1;
    goalReached = currentKg >= targetKg;
    remaining = targetKg - currentKg;
  } else {
    direction = 0;
    remaining = Math.abs(currentKg - targetKg);
    goalReached = remaining < 0.05;
  }

  let toGoKg = 0;
  if (!goalReached) {
    // Never show "0.0 to go" while the goal is not yet reached
    toGoKg = Math.max(0.1, round1(Math.max(0, remaining)));
  }

  // Distance beyond the target in the goal direction (maintain goals have no "past")
  const pastGoalKg = goalReached && direction !== 0 ? round1(Math.max(0, -remaining)) : 0;

  const changeTowardGoal = changeIsTowardGoal(startKg, targetKg, totalChangeKg);

  return { goalReached, toGoKg, pastGoalKg, totalChangeKg, changeTowardGoal };
}
