/**
 * Body mass index: the one formula, the one WHO category table (with colours), and the scale
 * ranges the BMI visuals draw on. Pure: no React.
 *
 * Chart colours follow a familiar blue, green, yellow, orange and red BMI palette.
 * The category labels and cutoffs remain the source of meaning, not colour alone.
 */
export interface BmiCategory {
  id: string;
  name: string;
  rangeLabel: string;
  color: string;
  /** Inclusive lower bound */
  minBMI: number;
  /** Exclusive upper bound */
  maxBMI: number;
  /** Width of this category on the speedometer gauge, in BMI units */
  span: number;
}

/** Gauge scale: needle range and the sum of the category spans. */
export const BMI_SCALE_MIN = 15;
export const BMI_GAUGE_MAX = 42;
/** Upper end of the compact bar on the Today tile. */
export const BMI_BAR_MAX = 40;

export const BMI_CATEGORIES: readonly BmiCategory[] = [
  {
    id: 'very_underweight',
    name: 'Very severely underweight',
    rangeLabel: 'BMI < 16.0',
    color: '#0284C7',
    minBMI: 0,
    maxBMI: 16.0,
    span: 1.0,
  },
  {
    id: 'severely_underweight',
    name: 'Severely underweight',
    rangeLabel: 'BMI 16.0 - 16.9',
    color: '#0EA5E9',
    minBMI: 16.0,
    maxBMI: 17.0,
    span: 1.0,
  },
  {
    id: 'underweight',
    name: 'Underweight',
    rangeLabel: 'BMI 17.0 - 18.4',
    color: '#38BDF8',
    minBMI: 17.0,
    maxBMI: 18.5,
    span: 1.5,
  },
  {
    id: 'normal',
    name: 'Normal',
    rangeLabel: 'BMI 18.5 - 24.9',
    color: '#22C55E',
    minBMI: 18.5,
    maxBMI: 25.0,
    span: 6.5,
  },
  {
    id: 'overweight',
    name: 'Overweight',
    rangeLabel: 'BMI 25.0 - 29.9',
    color: '#EAB308',
    minBMI: 25.0,
    maxBMI: 30.0,
    span: 5.0,
  },
  {
    id: 'obese_1',
    name: 'Obese Class I',
    rangeLabel: 'BMI 30.0 - 34.9',
    color: '#F97316',
    minBMI: 30.0,
    maxBMI: 35.0,
    span: 5.0,
  },
  {
    id: 'obese_2',
    name: 'Obese Class II',
    rangeLabel: 'BMI 35.0 - 39.9',
    color: '#EA580C',
    minBMI: 35.0,
    maxBMI: 40.0,
    span: 5.0,
  },
  {
    id: 'obese_3',
    name: 'Obese Class III',
    rangeLabel: 'BMI ≥ 40.0',
    color: '#DC2626',
    minBMI: 40.0,
    maxBMI: 100,
    span: 2.0,
  },
];

/**
 * BMI rounded to 0.1, or null when height or weight is missing. Never invents a height.
 */
export function computeBmi(
  weightKg: number | null | undefined,
  heightCm: number | null | undefined
): number | null {
  if (!weightKg || !heightCm || weightKg <= 0 || heightCm <= 0) return null;
  const heightM = heightCm / 100;
  return Math.round((weightKg / (heightM * heightM)) * 10) / 10;
}

export function getBmiCategory(bmi: number): BmiCategory {
  return BMI_CATEGORIES.find(c => bmi < c.maxBMI) ?? BMI_CATEGORIES[BMI_CATEGORIES.length - 1];
}

/** Text ink the BMI tag shade is mixed toward (the app's darkest text colour). */
const TAG_INK = '#0F172A';

const mixHex = (hex: string, target: string, weight: number): string => {
  const ch = (h: string, i: number) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
  return `#${[0, 1, 2]
    .map(i =>
      Math.round(ch(hex, i) * (1 - weight) + ch(target, i) * weight)
        .toString(16)
        .padStart(2, '0')
    )
    .join('')}`;
};

/**
 * Tag colours for a BMI category colour: a pale tint of it behind a deep shade of it, so the
 * category name stays at 5.8:1 or more even for the yellow "Overweight".
 */
export function bmiTagColors(color: string): { bg: string; text: string } {
  return { bg: mixHex(color, '#FFFFFF', 0.86), text: mixHex(color, TAG_INK, 0.55) };
}
