import { Colors, InsightsCategoryColors, TodayBodyPalette } from '../colors';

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

describe('Today body palette', () => {
  const P = TodayBodyPalette;

  it('keeps every hero text readable on the indigo surface', () => {
    expect(contrast(P.heroHeadline, P.heroBg)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(P.heroEyebrow, P.heroBg)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(P.heroBody, P.heroBg)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(P.heroButtonText, P.heroButtonBg)).toBeGreaterThanOrEqual(4.5);
  });

  it('keeps the hero dumbbell and leaf readable against the illustration', () => {
    expect(contrast(P.heroArtPlateBig, P.heroArtDisc)).toBeGreaterThanOrEqual(3);
    expect(contrast(P.heroArtBar, P.heroArtDisc)).toBeGreaterThanOrEqual(3);
    expect(contrast(P.heroArtPlateSmall, P.heroArtDisc)).toBeGreaterThanOrEqual(3);
    expect(contrast(P.heroArtLeaf, P.heroArtHillBack)).toBeGreaterThanOrEqual(3);
  });

  it('draws the BMI bands at 3:1 or more on white', () => {
    for (const band of [P.bmiBand0, P.bmiBand1, P.bmiBand2, P.bmiBand3]) {
      expect(contrast(band, Colors.card)).toBeGreaterThanOrEqual(3);
    }
  });

  it('reads the water card text on its tint', () => {
    const w = InsightsCategoryColors.hydration;
    expect(contrast(w.strong, w.tint)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(Colors.textSlate600, w.tint)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(w.strong, w.soft)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(w.accent, w.tint)).toBeGreaterThanOrEqual(3);
  });
});
