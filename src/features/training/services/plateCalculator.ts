import { GymProfile } from '../types/training.types';

export interface PlateSideEntry {
  kg: number;
  count: number;
  color: string;
}

export interface PlateCalculationResult {
  barKg: number;
  targetKg: number;
  loadedKg: number;
  perSide: PlateSideEntry[];
  exact: boolean;
  nearestLowerKg: number;
  nearestHigherKg: number;
}

const PLATE_COLORS: Record<string, string> = {
  '25': '#EF4444',
  '20': '#2563EB',
  '15': '#EAB308',
  '10': '#16A34A',
  '5': '#334155',
  '2.5': '#64748B',
  '1.25': '#94A3B8',
};

export function getPlateColor(plateKg: number): string {
  return PLATE_COLORS[String(plateKg)] ?? '#475569';
}

function greedySolveOneSide(
  targetSideKg: number,
  sizesDesc: number[],
  platesPairs: Record<string, number>
): { sideLoadedKg: number; perSide: PlateSideEntry[] } {
  let rem = Math.round(Math.max(0, targetSideKg) * 100) / 100;
  const perSide: PlateSideEntry[] = [];
  let sideLoadedKg = 0;

  for (const sz of sizesDesc) {
    const availPairs = Math.max(0, Math.floor(platesPairs[String(sz)] ?? 0));
    let used = 0;
    while (used < availPairs && rem + 0.001 >= sz) {
      used++;
      rem = Math.round((rem - sz) * 100) / 100;
      sideLoadedKg += sz;
    }
    if (used > 0) {
      perSide.push({ kg: sz, count: used, color: getPlateColor(sz) });
    }
  }

  return { sideLoadedKg: Math.round(sideLoadedKg * 100) / 100, perSide };
}

/**
 * Computes greedy barbell plate loading constrained by the active gym's plate pair stock.
 * When exact loading is impossible, computes nearest lower and higher loadable totals.
 */
export function calculateBarbellPlates(
  targetKg: number,
  gym?: Pick<GymProfile, 'barKg' | 'platesPairs'> | null
): PlateCalculationResult {
  const barKg = gym?.barKg && gym.barKg > 0 ? gym.barKg : 20;
  const platesPairs = gym?.platesPairs ?? {
    '25': 4,
    '20': 4,
    '15': 2,
    '10': 4,
    '5': 4,
    '2.5': 4,
    '1.25': 4,
  };
  const safeTarget = Number.isFinite(targetKg) ? targetKg : barKg;

  if (safeTarget <= barKg) {
    return {
      barKg,
      targetKg: safeTarget,
      loadedKg: barKg,
      perSide: [],
      exact: safeTarget === barKg,
      nearestLowerKg: barKg,
      nearestHigherKg: barKg,
    };
  }

  const sizesDesc = Object.keys(platesPairs)
    .map(Number)
    .filter(n => Number.isFinite(n) && n > 0)
    .sort((a, b) => b - a);

  const solved = greedySolveOneSide((safeTarget - barKg) / 2, sizesDesc, platesPairs);
  const loadedKg = Math.round((barKg + solved.sideLoadedKg * 2) * 100) / 100;
  const exact = Math.abs(loadedKg - safeTarget) < 0.01;

  let nearestHigherKg = loadedKg;
  if (!exact && sizesDesc.length > 0) {
    const minPlate = sizesDesc[sizesDesc.length - 1];
    const probe = greedySolveOneSide((safeTarget - barKg) / 2 + minPlate, sizesDesc, platesPairs);
    const cand = Math.round((barKg + probe.sideLoadedKg * 2) * 100) / 100;
    nearestHigherKg = cand >= safeTarget ? cand : loadedKg + minPlate * 2;
  }

  return {
    barKg,
    targetKg: safeTarget,
    loadedKg,
    perSide: solved.perSide,
    exact,
    nearestLowerKg: loadedKg,
    nearestHigherKg,
  };
}
