import { Colors, InsightsCategoryColors, InsightsPalette } from '../colors';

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

describe('Insights colours', () => {
  it.each(Object.entries(InsightsCategoryColors))(
    '%s: accent is a 3:1 mark and strong a 4.5:1 text on white and on its tint',
    (_name, c) => {
      expect(contrast(c.accent, Colors.card)).toBeGreaterThanOrEqual(3);
      expect(contrast(c.strong, Colors.card)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(c.strong, c.tint)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(Colors.textSlate600, c.tint)).toBeGreaterThanOrEqual(4.5);
    }
  );

  it('keeps the reflection hero text and the Ria card text readable', () => {
    const P = InsightsPalette;
    expect(contrast(P.textHeroHeadline, P.hero)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(P.textHeroBody, P.hero)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(P.riaText, P.ria)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(P.riaMuted, P.ria)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(P.riaActionText, P.riaAction)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(P.primaryButtonText, P.primaryButton)).toBeGreaterThanOrEqual(4.5);
  });
});
