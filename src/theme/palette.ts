/**
 * Calorify colour scales (OKLCH, 50 lightest to 950 darkest). Generated from
 * mockups/colour-system-src; regenerate there rather than editing a step by hand.
 * Components use the role tokens in `colors.ts`, not these steps directly.
 */

export type ScaleStep = 50 | 100 | 200 | 300 | 400 | 500 | 600 | 700 | 800 | 900 | 950;
export type ColorScale = Record<ScaleStep, string>;

export const Palette = {
  /** Forest green, the brand (700 is the logo colour) */
  primary: {
    50: '#F5F9EF',
    100: '#EBF0E4',
    200: '#D7DECE',
    300: '#BAC7B1',
    400: '#97AC91',
    500: '#719073',
    600: '#4B7558',
    700: '#235C42',
    800: '#104830',
    900: '#013521',
    950: '#012415',
  },
  /** Terracotta: calories and warm highlights */
  secondary: {
    50: '#FFF2EE',
    100: '#FEE4DB',
    200: '#FECCBC',
    300: '#F5AC94',
    400: '#E68768',
    500: '#D2603A',
    600: '#B24924',
    700: '#95330C',
    800: '#772301',
    900: '#591800',
    950: '#3F0F00',
  },
  /** Warm green-grey: text, surfaces, borders */
  neutral: {
    50: '#F7F7F3',
    100: '#EDEDE8',
    200: '#DDDDD6',
    300: '#C4C6BC',
    400: '#A7AB9F',
    500: '#8A8F83',
    600: '#6B7566',
    700: '#565C52',
    800: '#41473E',
    900: '#2E342B',
    950: '#1E241B',
  },
  /** Water */
  water: {
    50: '#F0F8FF',
    100: '#E0F0FE',
    200: '#C8E2F8',
    300: '#A8CDEB',
    400: '#82B3DB',
    500: '#5A98C9',
    600: '#2E7DB5',
    700: '#156397',
    800: '#024C78',
    900: '#00385A',
    950: '#00253F',
  },
  /** Steps (amber) */
  steps: {
    50: '#FFF3E6',
    100: '#FBE7D1',
    200: '#F0D4B4',
    300: '#E1B98C',
    400: '#CD9A5B',
    500: '#B7791F',
    600: '#996100',
    700: '#7B4D01',
    800: '#5F3B02',
    900: '#472B01',
    950: '#311C01',
  },
  /** Weight (plum-rose) */
  weight: {
    50: '#FEF3F7',
    100: '#FFE6EF',
    200: '#F5D3E0',
    300: '#E7B8CA',
    400: '#D498AF',
    500: '#C07694',
    600: '#A9567A',
    700: '#8B4061',
    800: '#702B4B',
    900: '#581837',
    950: '#420626',
  },
  /** Training (indigo) */
  training: {
    50: '#F5F6FE',
    100: '#E6E9FE',
    200: '#CFD5FC',
    300: '#B2BAEF',
    400: '#919ADF',
    500: '#7179CD',
    600: '#5458B8',
    700: '#41439B',
    800: '#313081',
    900: '#221E6A',
    950: '#170D55',
  },
  /** Protein */
  protein: {
    50: '#EEFCEA',
    100: '#E4F5DE',
    200: '#D1E9C9',
    300: '#B5D6AA',
    400: '#94BF84',
    500: '#71A75D',
    600: '#4F8F35',
    700: '#38731D',
    800: '#235A02',
    900: '#174200',
    950: '#0D2D00',
  },
  /** Carbs */
  carbs: {
    50: '#FEF5E2',
    100: '#FBEAC9',
    200: '#F2D9A7',
    300: '#E4C073',
    400: '#D2A12A',
    500: '#B38609',
    600: '#936D05',
    700: '#765700',
    800: '#5B4202',
    900: '#433001',
    950: '#2E2001',
  },
  /** Fat */
  fat: {
    50: '#FFF2EA',
    100: '#FCE5D6',
    200: '#F1D1BB',
    300: '#E2B697',
    400: '#CF956C',
    500: '#B8743F',
    600: '#9B5C29',
    700: '#804714',
    800: '#673400',
    900: '#4D2501',
    950: '#371800',
  },
  /** Errors and destructive actions */
  error: {
    50: '#FEF4F2',
    100: '#FEE7E2',
    200: '#FECFC7',
    300: '#F8AFA2',
    400: '#E88A7C',
    500: '#D66353',
    600: '#C0392B',
    700: '#A02116',
    800: '#840300',
    900: '#620300',
    950: '#460100',
  },
} as const satisfies Record<string, ColorScale>;
