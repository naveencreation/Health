import {
  LBS_PER_KG,
  clampHeightCm,
  cmToFtIn,
  displayToKg,
  ftInToCm,
  kgFactor,
  kgToDisplay,
  tenthsToKg,
  toTenths,
} from '../units';

describe('weight units', () => {
  it('rounds display values to 0.1 and storage to 0.01', () => {
    expect(kgToDisplay(72.46, 'kg')).toBe(72.5);
    expect(kgToDisplay(80, 'lbs')).toBe(176.4);
    expect(displayToKg(176.4, 'lbs')).toBe(80.01);
    expect(displayToKg(72.456, 'kg')).toBe(72.46);
  });

  it('exposes the conversion factor', () => {
    expect(kgFactor('kg')).toBe(1);
    expect(kgFactor('lbs')).toBe(LBS_PER_KG);
  });

  it('keeps picker tenths clamped', () => {
    expect(tenthsToKg(2007, 'kg')).toBe(200);
    expect(toTenths(10, 'kg')).toBe(300);
    expect(toTenths(72.5, 'kg')).toBe(725);
    expect(toTenths(80, 'lbs')).toBe(1764);
    expect(tenthsToKg(660, 'lbs')).toBe(30);
  });
});

describe('height units', () => {
  it('converts between cm and ft/in within the picker range', () => {
    expect(ftInToCm(5, 7)).toBe(170);
    expect(cmToFtIn(170)).toEqual({ ft: 5, inch: 7 });
    expect(cmToFtIn(250)).toEqual({ ft: 8, inch: 2 });
    expect(ftInToCm(8, 11)).toBe(249);
    expect(ftInToCm(3, 0)).toBe(100);
    expect(clampHeightCm(50)).toBe(100);
  });
});
