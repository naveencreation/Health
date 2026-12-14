/** Strength sessions inside a viewed Insights period. Pure: no React, no feature imports. */

export interface CountableSession {
  /** Local YYYY-MM-DD of the session */
  date: string;
  deleted?: boolean;
}

/** Sessions whose date falls on or between `startDate` and `endDate` (YYYY-MM-DD), deleted ones left out. */
export function countSessionsInRange(
  sessions: readonly CountableSession[],
  startDate: string,
  endDate: string
): number {
  let n = 0;
  for (const s of sessions) {
    if (s.deleted) continue;
    if (s.date >= startDate && s.date <= endDate) n++;
  }
  return n;
}

/** Sessions in a period given its dates (any order); 0 when the period has no dates. */
export function countSessionsInDates(
  sessions: readonly CountableSession[],
  dates: readonly string[]
): number {
  if (dates.length === 0) return 0;
  let lo = dates[0];
  let hi = dates[0];
  for (const d of dates) {
    if (d < lo) lo = d;
    if (d > hi) hi = d;
  }
  return countSessionsInRange(sessions, lo, hi);
}
