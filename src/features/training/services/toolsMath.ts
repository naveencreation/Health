/**
 * Pure maths for the Tools calculators that have no shared service yet: body fat (US Navy), FFMI,
 * DOTS, Wilks, strength level, protein range, water and the macro split. 1RM, RPE load, plates,
 * warm-up, BMI and BMR reuse `trainingMath`, `plateCalculator`, `warmupCalculator`,
 * `domain/bmi` and `domain/plan`. Weights are kg, lengths cm.
 */

const r1 = (n: number): number => Math.round(n * 10) / 10;
const clamp = (n: number, a: number, b: number): number => Math.min(b, Math.max(a, n));
export type ToolSex = 'male' | 'female';

export function bmiLabel(bmi: number): string {
  if (bmi < 18.5) return 'Underweight';
  if (bmi < 25) return 'Normal';
  if (bmi < 30) return 'Overweight';
  return 'Obese';
}

export interface MacroSplit {
  protein: number;
  carbs: number;
  fat: number;
}
/** 30 % protein, 40 % carbs, 30 % fat of the calories, in grams. */
export function macroSplit(kcal: number): MacroSplit {
  return {
    protein: Math.round((kcal * 0.3) / 4),
    carbs: Math.round((kcal * 0.4) / 4),
    fat: Math.round((kcal * 0.3) / 9),
  };
}

/** US Navy body fat %, clamped to 3 to 50; null when the girths make no sense. */
export function navyBodyFat(
  sex: ToolSex,
  heightCm: number,
  neckCm: number,
  waistCm: number,
  hipCm = 0
): number | null {
  const girth = sex === 'female' ? waistCm + hipCm - neckCm : waistCm - neckCm;
  if (!(girth > 0)) return null;
  const v =
    sex === 'female'
      ? 495 /
          (1.29579 -
            0.35004 * Math.log10(waistCm + hipCm - neckCm) +
            0.221 * Math.log10(heightCm)) -
        450
      : 495 / (1.0324 - 0.19077 * Math.log10(waistCm - neckCm) + 0.15456 * Math.log10(heightCm)) -
        450;
  if (!Number.isFinite(v)) return null;
  return r1(clamp(v, 3, 50));
}

export interface FfmiResult {
  leanKg: number;
  ffmi: number;
  level: string;
}
/** Fat-free mass index, height adjusted; women read three points higher. */
export function ffmi(sex: ToolSex, kg: number, heightCm: number, bodyFatPct: number): FfmiResult {
  const lean = kg * (1 - bodyFatPct / 100);
  const m = heightCm / 100;
  const v = lean / (m * m) + 6.1 * (1.8 - m);
  const s = sex === 'female' ? v + 3 : v;
  const level =
    s < 18
      ? 'Below average'
      : s < 20
        ? 'Average'
        : s < 22
          ? 'Above average'
          : s < 25
            ? 'Excellent'
            : 'Exceptional';
  return { leanKg: r1(lean), ffmi: r1(v), level };
}

const DOTS_COEF: Record<ToolSex, number[]> = {
  male: [-307.75076, 24.0900756, -0.1918759221, 0.0007391293, -0.000001093],
  female: [-57.96288, 13.6175032, -0.1126655495, 0.0005158568, -0.0000010706],
};
export function dotsScore(sex: ToolSex, bodyKg: number, totalKg: number): number {
  const c = DOTS_COEF[sex];
  const b = clamp(bodyKg, 40, sex === 'female' ? 150 : 210);
  const d = c[0] + c[1] * b + c[2] * b ** 2 + c[3] * b ** 3 + c[4] * b ** 4;
  return r1((totalKg * 500) / d);
}

const WILKS_COEF: Record<ToolSex, number[]> = {
  male: [-216.0475144, 16.2606339, -0.002388645, -0.00113732, 7.01863e-6, -1.291e-8],
  female: [
    594.31747775582, -27.23842536447, 0.82112226871, -0.00930733913, 0.00004731582, -9.054e-8,
  ],
};
export function wilksScore(sex: ToolSex, bodyKg: number, totalKg: number): number {
  const c = WILKS_COEF[sex];
  const b = sex === 'female' ? clamp(bodyKg, 26.51, 154.53) : clamp(bodyKg, 40, 201.9);
  const d = c.reduce((acc, k, i) => acc + k * b ** i, 0);
  return r1((totalKg * 500) / d);
}

export function strengthLevel(score: number): string {
  if (score < 250) return 'Beginner';
  if (score < 325) return 'Intermediate';
  if (score < 400) return 'Advanced';
  if (score < 475) return 'Very advanced';
  return 'Elite';
}

export type ProteinGoal = 'lose' | 'hold' | 'gain';
const PROTEIN_PER_KG: Record<ProteinGoal, [number, number]> = {
  lose: [1.8, 2.2],
  hold: [1.4, 1.8],
  gain: [1.6, 2.2],
};
/** Grams a day, each end rounded to 5 g. */
export function proteinRange(goal: ProteinGoal, kg: number): [number, number] {
  const [lo, hi] = PROTEIN_PER_KG[goal] ?? PROTEIN_PER_KG.hold;
  const to5 = (n: number) => Math.round(n / 5) * 5;
  return [to5(kg * lo), to5(kg * hi)];
}

/** Litres a day: 35 ml per kg plus 12 ml per training minute. */
export function waterLitres(kg: number, trainingMinutes: number): number {
  return r1((kg * 35 + trainingMinutes * 12) / 1000);
}

/** Percentage of a 1RM, for the "x% of your max" shortcut. */
export const percentOf = (oneRm: number, pct: number): number => (oneRm * pct) / 100;
