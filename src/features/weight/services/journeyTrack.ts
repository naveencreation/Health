/** Positions of Start / Goal / Latest along the weight journey line. Pure: no React. */

export interface JourneyPoint {
  key: 'start' | 'goal' | 'latest';
  value: number;
  /** Position along the line, 0 (left) to 1 (right) */
  fraction: number;
  anchor: 'start' | 'middle' | 'end';
}

export interface JourneyTrack {
  points: JourneyPoint[];
  /** The solid part runs from the line's first point to this fraction, the dashed part after */
  solidEnd: number;
}

/**
 * The line spans the min to max of the values and reads start -> latest: start sits on the left
 * and the values run in the direction of progress (a loss reads high to low). A missing goal
 * (null or not positive) is left out. Equal values spread out so the points stay apart.
 */
export function buildJourneyTrack(
  start: number,
  goal: number | null,
  latest: number
): JourneyTrack {
  const hasGoal = goal !== null && Number.isFinite(goal) && goal > 0;
  const values = [start, latest, ...(hasGoal ? [goal as number] : [])];
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min;

  let dir = Math.sign(latest - start);
  if (dir === 0 && hasGoal) dir = Math.sign((goal as number) - start);
  const first = dir < 0 ? max : min;

  const frac = (v: number) => (range === 0 ? 0 : Math.abs(v - first) / range);
  let points: JourneyPoint[] = [
    { key: 'start', value: start, fraction: frac(start), anchor: 'middle' },
    ...(hasGoal
      ? [{ key: 'goal' as const, value: goal as number, fraction: frac(goal as number), anchor: 'middle' as const }]
      : []),
    { key: 'latest', value: latest, fraction: frac(latest), anchor: 'middle' },
  ];
  if (range === 0) {
    // Nothing to measure: lay the points out evenly, start to latest
    points = points.map((p, i) => ({ ...p, fraction: i / (points.length - 1) }));
  }
  const ordered = [...points].sort((a, b) => a.fraction - b.fraction);
  const left = ordered[0];
  const right = ordered[ordered.length - 1];
  points = points.map(p => ({
    ...p,
    anchor: p === left ? 'start' : p === right ? 'end' : 'middle',
  }));

  const startF = points[0].fraction;
  const goalP = points.find(p => p.key === 'goal');
  const latestP = points[points.length - 1];
  // Progress so far ends at whichever of goal / latest is nearer to the start
  const solidEnd = goalP
    ? Math.abs(goalP.fraction - startF) <= Math.abs(latestP.fraction - startF)
      ? goalP.fraction
      : latestP.fraction
    : latestP.fraction;
  return { points, solidEnd };
}
