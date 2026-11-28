import type { UserGoals } from '@/types';

/**
 * The goal keys whose value differs between `prev` and `next`. The streak is recomputed from the
 * logs, so it never counts as a user edit.
 */
export function changedGoalKeys(prev: UserGoals | null, next: UserGoals): (keyof UserGoals)[] {
  if (!prev) return [];
  const before: Record<string, unknown> = { ...prev };
  const after: Record<string, unknown> = { ...next };
  return [...new Set([...Object.keys(before), ...Object.keys(after)])].filter(
    (key): key is keyof UserGoals =>
      key !== 'streakDays' && JSON.stringify(before[key]) !== JSON.stringify(after[key])
  );
}

/** `base` with the values of `keys` taken from `source`. */
export function withGoalKeys(
  base: UserGoals,
  source: UserGoals,
  keys: Iterable<keyof UserGoals>
): UserGoals {
  const result: UserGoals = { ...base };
  for (const key of keys) Object.assign(result, { [key]: source[key] });
  return result;
}
