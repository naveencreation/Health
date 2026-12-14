import { BMI_CATEGORIES, bmiTagColors } from '../bmi';

const channel = (v: number): number => {
  const s = v / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
};

const luminance = (hex: string): number => {
  const n = parseInt(hex.slice(1), 16);
  return (
    0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255)
  );
};

const contrast = (a: string, b: string): number => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

describe('bmiTagColors', () => {
  it.each(BMI_CATEGORIES.map(c => [c.name, c.color]))(
    '%s: the tag text is readable on its tint',
    (_name, color) => {
      const { bg, text } = bmiTagColors(color);
      expect(bg).toMatch(/^#[0-9a-f]{6}$/);
      expect(contrast(text, bg)).toBeGreaterThanOrEqual(4.5);
    }
  );
});
