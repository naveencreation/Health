/**
 * Real barcode encoders for the gym pass: EAN-13 and Code 39. A QR code is not generated here;
 * a pass that is a QR code is kept as a photo of the code instead.
 */
export interface BarRun {
  bar: boolean;
  /** Width in modules */
  width: number;
}

const L = [
  '0001101',
  '0011001',
  '0010011',
  '0111101',
  '0100011',
  '0110001',
  '0101111',
  '0111011',
  '0110111',
  '0001011',
];
const G = [
  '0100111',
  '0110011',
  '0011011',
  '0100001',
  '0011101',
  '0111001',
  '0000101',
  '0010001',
  '0001001',
  '0010111',
];
const R = [
  '1110010',
  '1100110',
  '1101100',
  '1000010',
  '1011100',
  '1001110',
  '1010000',
  '1000100',
  '1001000',
  '1110100',
];
const PARITY = [
  'LLLLLL',
  'LLGLGG',
  'LLGGLG',
  'LLGGGL',
  'LGLLGG',
  'LGGLLG',
  'LGGGLL',
  'LGLGLG',
  'LGLGGL',
  'LGGLGL',
];

export function ean13CheckDigit(first12: string): number {
  let sum = 0;
  for (let i = 0; i < 12; i++) sum += Number(first12[i]) * (i % 2 === 0 ? 1 : 3);
  return (10 - (sum % 10)) % 10;
}
/** 12 digits (check digit is added) or 13 digits with a correct check digit. */
export function isValidEan13(code: string): boolean {
  if (/^\d{12}$/.test(code)) return true;
  return /^\d{13}$/.test(code) && ean13CheckDigit(code.slice(0, 12)) === Number(code[12]);
}
export function normalizeEan13(code: string): string {
  return code.length === 12 ? code + ean13CheckDigit(code) : code;
}

export function modulesToRuns(modules: string): BarRun[] {
  const runs: BarRun[] = [];
  for (const ch of modules) {
    const bar = ch === '1';
    const last = runs[runs.length - 1];
    if (last && last.bar === bar) last.width += 1;
    else runs.push({ bar, width: 1 });
  }
  return runs;
}

/** 95 modules: guard, six left digits, centre guard, six right digits, guard. */
export function ean13Modules(code: string): string {
  const d = normalizeEan13(code);
  const parity = PARITY[Number(d[0])];
  let out = '101';
  for (let i = 0; i < 6; i++) {
    const n = Number(d[i + 1]);
    out += parity[i] === 'L' ? L[n] : G[n];
  }
  out += '01010';
  for (let i = 7; i < 13; i++) out += R[Number(d[i])];
  return out + '101';
}

/** Nine elements per character, bar first then space; 'w' is a wide element. */
const C39: Record<string, string> = {
  '0': 'nnnwwnwnn',
  '1': 'wnnwnnnnw',
  '2': 'nnwwnnnnw',
  '3': 'wnwwnnnnn',
  '4': 'nnnwwnnnw',
  '5': 'wnnwwnnnn',
  '6': 'nnwwwnnnn',
  '7': 'nnnwnnwnw',
  '8': 'wnnwnnwnn',
  '9': 'nnwwnnwnn',
  A: 'wnnnnwnnw',
  B: 'nnwnnwnnw',
  C: 'wnwnnwnnn',
  D: 'nnnnwwnnw',
  E: 'wnnnwwnnn',
  F: 'nnwnwwnnn',
  G: 'nnnnnwwnw',
  H: 'wnnnnwwnn',
  I: 'nnwnnwwnn',
  J: 'nnnnwwwnn',
  K: 'wnnnnnnww',
  L: 'nnwnnnnww',
  M: 'wnwnnnnwn',
  N: 'nnnnwnnww',
  O: 'wnnnwnnwn',
  P: 'nnwnwnnwn',
  Q: 'nnnnnnwww',
  R: 'wnnnnnwwn',
  S: 'nnwnnnwwn',
  T: 'nnnnwnwwn',
  U: 'wwnnnnnnw',
  V: 'nwwnnnnnw',
  W: 'wwwnnnnnn',
  X: 'nwnnwnnnw',
  Y: 'wwnnwnnnn',
  Z: 'nwwnwnnnn',
  '-': 'nwnnnnwnw',
  '.': 'wwnnnnwnn',
  ' ': 'nwwnnnwnn',
  '*': 'nwnnwnwnn',
  $: 'nwnwnwnnn',
  '/': 'nwnwnnnwn',
  '+': 'nwnnnwnwn',
  '%': 'nnnwnwnwn',
};
export const CODE39_CHARS = Object.keys(C39).filter(c => c !== '*');
export const isValidCode39 = (code: string): boolean =>
  code.length > 0 &&
  code.length <= 40 &&
  [...code.toUpperCase()].every(c => CODE39_CHARS.includes(c));

/** Runs for `*CODE*`; wide = 3 modules, narrow = 1, one narrow space between characters. */
export function code39Runs(code: string): BarRun[] {
  const text = `*${code.toUpperCase()}*`;
  const runs: BarRun[] = [];
  [...text].forEach((ch, ci) => {
    const pat = C39[ch];
    if (!pat) return;
    [...pat].forEach((e, i) => runs.push({ bar: i % 2 === 0, width: e === 'w' ? 3 : 1 }));
    if (ci < text.length - 1) runs.push({ bar: false, width: 1 });
  });
  return runs;
}

export type PassTypeName = 'EAN-13' | 'Code 39' | 'Photo';
export function isValidPassCode(type: PassTypeName, code: string): boolean {
  if (type === 'EAN-13') return isValidEan13(code.trim());
  if (type === 'Code 39') return isValidCode39(code.trim());
  return true;
}
export function passRuns(type: PassTypeName, code: string): BarRun[] {
  if (type === 'EAN-13') return modulesToRuns(ean13Modules(code.trim()));
  if (type === 'Code 39') return code39Runs(code.trim());
  return [];
}
