import { Palette } from './palette';

const P = Palette.primary;
const S = Palette.secondary;
const N = Palette.neutral;
const W = Palette.water;
const ST = Palette.steps;
const WT = Palette.weight;
const TR = Palette.training;
const PR = Palette.protein;
const CB = Palette.carbs;
const FT = Palette.fat;
const ER = Palette.error;

/**
 * App colour tokens. Values point into the scales in `palette.ts` (see
 * mockups/colour-system.html). Forest green is the brand; terracotta is calories only.
 * Green never marks a value as "good" on a chart.
 */
export const Colors = {
  // Brand: forest green (buttons, active states, brand surfaces, links)
  primary: P[700],
  primaryDark: P[800],
  primaryDeep: P[800],
  primaryLight: P[100], // Brand container / inactive brand track
  primaryMuted: P[300],
  primaryContainer: P[100],
  onPrimary: '#FFFFFF',
  onPrimaryContainer: P[800],

  // Calories: terracotta (the calorie ring, eaten and burned values, calorie charts)
  calories: S[500],
  caloriesDark: S[600],
  caloriesDeep: S[700], // Calorie-coloured text (4.5:1 on white, tint and track)
  caloriesLight: S[50],
  caloriesTrack: S[100],
  caloriesBorder: S[200],

  // Macro Nutrient Palette
  protein: PR[600],
  proteinLight: PR[100],
  proteinBorder: PR[200],
  proteinDark: PR[700],
  proteinContainer: PR[100],
  onProteinContainer: PR[700],

  carbs: CB[400],
  carbsLight: CB[100],
  carbsBorder: CB[200],
  carbsDark: CB[700],
  carbsContainer: CB[100],
  onCarbsContainer: CB[700],

  fat: FT[500],
  fatLight: FT[100],
  fatTrack: FT[100],
  fatBorder: FT[200],
  fatDark: FT[700],
  fatContainer: FT[100],
  onFatContainer: FT[700],

  fiber: '#0F8A7E', // Teal, kept apart from the brand and protein greens
  fiberLight: '#DDF3EF',
  fiberTrack: '#DDF3EF',
  fiberBorder: '#B5E2DA',
  fiberDark: '#0B6157',
  fiberContainer: '#DDF3EF',
  onFiberContainer: '#0B6157',
  fibre: '#0F8A7E', // Alias matching DESIGN.md
  fibreLight: '#DDF3EF',
  fibreContainer: '#DDF3EF',
  onFibreContainer: '#0B6157',

  // Legacy Material aliases
  secondary: S[500],
  onSecondary: '#FFFFFF',
  secondaryContainer: S[100],
  onSecondaryContainer: S[700],
  tertiary: CB[400],
  onTertiary: CB[900],
  tertiaryContainer: CB[100],
  onTertiaryContainer: CB[700],

  // Navigation and chrome
  accentLime: P[700], // Centre camera button (name kept for existing call sites)
  buttonBorder: N[200], // Topbar circle button border
  badgeOrange: S[500], // Notification badge dot
  iconNavy: N[950], // Standard icon stroke
  iconNavyAlt: N[900],

  // Status. Success reuses the brand green, warning the amber family.
  success: P[700],
  successLight: P[100],
  successDark: P[800],
  danger: ER[600],
  dangerDark: ER[700],
  dangerLight: ER[100],
  warning: ST[500],
  warningLight: ST[100],
  warningDark: ST[700],
  error: ER[600],
  errorDark: ER[700],
  errorLight: ER[50],
  errorContainer: ER[100],
  onErrorContainer: ER[800],

  // Surfaces
  background: N[50], // Warm linen canvas
  backgroundCanvas: N[50],
  backgroundAlt: N[50],
  surfaceDim: N[100],
  card: '#FFFFFF',
  cardHover: N[50],
  surfaceLow: N[50],
  surfaceContainer: N[100], // Recessed tab switcher / stepper track
  surfaceInset: N[100],
  surfaceVariant: N[100],
  inverseSurface: N[900],
  inverseOnSurface: N[50],

  // Borders
  border: 'rgba(30, 36, 27, 0.08)', // 1px hairline
  borderWhisper: 'rgba(30, 36, 27, 0.08)',
  borderSubtle: 'rgba(30, 36, 27, 0.10)', // Popover / trigger hairline
  borderMedium: N[300],
  borderLight: N[100],
  borderInset: N[200],
  borderCard: 'rgba(30, 36, 27, 0.08)',

  // Text (warm green-grey; never pure black)
  textPrimary: N[950],
  textSlate800: N[900],
  textSlate700: N[800],
  textSlate600: N[700],
  textSecondary: '#606A5C', // Between neutral 600 and 700: 4.5:1 on the canvas and the sunken surface
  textMuted: N[500], // Placeholder and axis copy
  textLight: N[300], // Inactive iconography & dividers
  textInverse: '#FFFFFF',
  textDisabled: N[400],

  // Water
  water: W[600],
  waterSecondary: W[400],
  waterLight: W[50],
  waterTrack: W[100],
  waterBorder: W[200],
  waterDark: W[700],
  waterContainer: W[100],
  onWaterContainer: W[700],

  // Steps: amber, kept apart from calories terracotta
  steps: ST[500],
  stepsSecondary: ST[400],
  stepsLight: ST[50],
  stepsTrack: ST[200],
  stepsBorder: ST[200],
  stepsDark: ST[700],
  stepsContainer: ST[200],
  onStepsContainer: ST[700],

  // Active burn (calories burned): the calorie family
  burn: S[500],
  burnLight: S[50],
  burnBorder: S[200],
  burnDark: S[700],

  // Weight: plum-rose
  weight: WT[600],
  weightSecondary: WT[400],
  weightLight: WT[50],
  weightTrack: WT[100],
  weightBorder: WT[200],
  weightDark: WT[700],
  weightContainer: WT[100],
  onWeightContainer: WT[700],
  // Weight deltas stay in the weight family: the sign and arrow carry the direction, not green
  weightLoss: WT[800],
  weightGain: WT[600],

  // Training: indigo
  training: TR[600],
  trainingSecondary: TR[500],
  trainingLight: TR[50],
  trainingWinTint: P[50], // Journal win note tint
  trainingSky: W[600], // Journal folder accent
  trainingTrack: TR[100],
  trainingBorder: TR[200],
  trainingDark: TR[700],
  // Muscle heat tiers 0 and 2 (tiers 1/3/4 reuse trainingBorder/trainingSecondary/training)
  trainingHeat0: TR[50],
  trainingHeat2: TR[400],
  // Hairline borders for warning / error tinted chips and buttons
  warningBorder: ST[200],
  errorBorder: ER[200],

  // Brand hero gradient (light sage -> forest)
  heroGradientStart: P[400],
  heroGradientEnd: P[700],

  // Chart tokens
  chartGrid: N[100], // soft horizontal grid lines
  chartGridDashed: 'rgba(30, 36, 27, 0.05)', // dashed (4,4) gridlines in Training charts
  stepsMet: ST[300], // step bars on days that met the goal
  waterOther: W[300], // non-water drinks in the water tooltip

  // Elevation & Overlays
  shadowColor: N[950],
  overlayScrim: 'rgba(30, 36, 27, 0.4)',
  overlayDark: 'rgba(30, 36, 27, 0.65)',
};

/**
 * Insights palette. Neutral surfaces, text and the Ria card use the app theme (`Colors`); each
 * habit's own colours live in `InsightsCategoryColors`. Use only on the Insights screens.
 */
export const InsightsPalette = {
  // Page, cards and surfaces
  pageBg: Colors.background,
  card: Colors.card,
  cardBorder: Colors.border,
  tile: Colors.surfaceContainer,
  quiet: Colors.surfaceContainer,
  quietTile: Colors.borderInset,
  line: Colors.borderInset,
  rowDivider: Colors.borderLight,
  pillBg: Colors.surfaceContainer,
  // The reflection hero: soft terracotta
  hero: P[100],
  heroLine: P[200],
  emptyHero: P[100],
  // Ria, the coach card: deep terracotta with white text
  ria: P[800],
  riaAvatar: P[700],
  riaAction: P[700],
  riaText: Colors.textInverse,
  riaMuted: P[200],
  riaSubtle: P[200],
  riaActionText: Colors.textInverse,
  riaSpark: P[100],
  riaSparkDot: P[300],
  riaOfflineBg: P[700],
  riaOfflineText: P[200],
  // Text
  textStrong: Colors.textPrimary,
  textTitle: Colors.textPrimary,
  textHeroHeadline: P[900],
  textHeroBody: P[800],
  detailBody: Colors.textSlate700,
  textSection: Colors.textPrimary,
  textHead: Colors.textSlate800,
  textSubtitle: Colors.textSecondary,
  textSectionSub: Colors.textSecondary,
  muted: Colors.textSlate600,
  unit: Colors.textSlate600,
  eyebrow: P[800],
  heroNote: P[800],
  foot: Colors.textSlate600,
  target: Colors.textSlate800,
  positive: Colors.textSlate700,
  delta: Colors.textPrimary,
  // Header, period switch and tab track
  tabText: Colors.textSlate600,
  tabActiveText: Colors.textPrimary,
  tabTrack: Colors.surfaceContainer,
  tabShadow: Colors.shadowColor,
  period: Colors.textSlate700,
  periodIcon: Colors.textSlate600,
  headerBorder: Colors.borderInset,
  headerIcon: Colors.textSlate800,
  tileIcon: Colors.textSlate700,
  arrow: Colors.textSlate600,
  endnote: Colors.textSecondary,
  // Charts (neutral parts)
  chartCaption: Colors.textSlate600,
  chartAxis: Colors.textSlate600,
  gridLine: Colors.borderInset,
  ringText: Colors.textPrimary,
  ringCaption: Colors.textSlate600,
  trainAxis: Colors.textSlate600,
  calWeekday: Colors.textSlate600,
  slotOff: Colors.surfaceContainer,
  slotDot: Colors.textMuted,
  slotUnit: Colors.textSlate600,
  trainingNote: Colors.textSlate600,
  legendText: Colors.textSlate600,
  selectionBg: Colors.surfaceContainer,
  selectionText: Colors.textSlate800,
  softText: Colors.textSlate600,
  dotOff: Colors.surfaceContainer,
  calTrack: Colors.surfaceContainer,
  calStat: Colors.textPrimary,
  // Consistency calendar: neutral states (the filled levels come from the category)
  calDayNone: Colors.borderInset,
  calDayText: Colors.textPrimary,
  dayDash: Colors.textSlate600,
  // Weight line chart (neutral parts)
  weightLabel: Colors.textSlate700,
  weightAxis: Colors.textSlate600,
  // First-time and empty states
  emptyCaption: Colors.textSlate600,
  periodNote: Colors.textSlate600,
  historyTile: Colors.surfaceContainer,
  historyTitle: Colors.textSlate800,
  historyBody: Colors.textSlate600,
  secondaryButton: Colors.primaryDeep,
  primaryButton: Colors.primaryDeep,
  primaryButtonText: Colors.textInverse,
  placeholderFill: Colors.surfaceContainer,
  placeholderStroke: Colors.borderInset,
  placeholderBase: Colors.borderInset,
  placeholderGlass: Colors.card,
  placeholderGlassEdge: Colors.borderMedium,
  placeholderDots: Colors.borderMedium,
  placeholderDot: Colors.borderInset,
  // Partial-data and goals-missing notices
  noticeBg: Colors.surfaceContainer,
  noticeBorder: Colors.borderInset,
  noticeIconBg: Colors.borderInset,
  noticeIcon: Colors.textSlate700,
  badgeBorder: Colors.borderInset,
  lastKnownBg: Colors.surfaceContainer,
  lastKnownBorder: Colors.borderInset,
  lastKnownValue: Colors.textSlate800,
  bannerBorder: Colors.borderInset,
  goalButton: Colors.primaryDeep,
  goalMuted: Colors.textSlate600,
  goalLink: Colors.primaryDeep,
  goalBadgeBodyBorder: Colors.borderInset,
  baselineNoGoal: Colors.borderInset,
  // Loading skeleton (neutral greys; the Ria card keeps its terracotta)
  skBase: Colors.borderInset,
  skHero: Colors.borderMedium,
  skTint: Colors.borderInset,
  skRia: P[800],
  skRing: Colors.borderInset,
  skPlotLine: Colors.borderMedium,
  skChartBase: Colors.borderInset,
  loadingNote: Colors.textSlate600,
  loadingDot: P[700],
  // Offline banner, saved label and the per-card error
  offlineBannerBg: Colors.surfaceContainer,
  offlineBannerBorder: Colors.borderInset,
  offlineIcon: Colors.textSlate700,
  offlineBody: Colors.textSlate600,
  savedLabel: Colors.textSlate600,
  errorBorder: Colors.borderInset,
  errorTitle: Colors.textSlate800,
  errorCopy: Colors.textSlate600,
  retryBg: Colors.surfaceContainer,
  retryBorder: Colors.borderInset,
  retryText: Colors.textSlate800,
  errorArtBg: Colors.surfaceContainer,
  errorArtFill: Colors.card,
  errorArtStroke: Colors.textMuted,
  errorArtMark: Colors.textSecondary,
  errorArtDot: Colors.borderMedium,
  // Illustrations: the week hero, a path through sage hills
  heroSky: P[200],
  heroSun: ST[100],
  heroHillFar: P[300],
  heroHillNear: P[500],
  heroPath: P[50],
  heroStemA: P[800],
  heroLeafA: PR[500],
  heroStemB: P[800],
  heroLeafB: PR[400],
  heroSpark: ST[100],
  heroSparkIcon: P[800],
  // Month hero: a growing plant
  plantSky: P[200],
  plantSun: ST[100],
  plantHillFar: P[300],
  plantHillNear: P[500],
  plantStem: P[800],
  plantLeafLow: PR[500],
  plantLeafMid: P[700],
  plantLeafUpper: PR[300],
  plantLeafTop: PR[400],
  plantBud: S[400],
  plantSpark: ST[100],
  // Year hero: a mountain journey
  mountainSky: P[200],
  mountainSun: ST[100],
  mountainRange: P[300],
  mountainSnow: P[50],
  mountainHill: P[500],
  mountainPath: P[50],
  mountainTree: P[800],
  // Scenes shared by the first-time, empty-period, partial and goals-missing heroes
  sceneSky: P[200],
  sceneSun: ST[100],
  sceneSpark: ST[100],
  sceneRidge: P[300],
  sceneGround: P[200],
  sceneAccent: P[600],
  bookCover: P[500],
  bookPageRight: P[50],
  bookPageLine: P[200],
  bookPageLineStrong: P[300],
  sproutStem: P[800],
  sproutLeafA: PR[500],
  sproutLeafB: P[700],
  sproutLeafC: PR[300],
  calendarHill: P[300],
  calendarBack: P[500],
  calendarHeader: P[600],
  calendarCell: P[50],
  calendarDash: P[200],
  compassHill: P[300],
  compassRim: P[500],
  compassRing: P[200],
  compassTick: P[700],
  compassNeedle: P[800],
  waterOther: Colors.waterOther,
  // Hydration detail hero: a glass with drops
  artGlassDisc: Colors.waterBorder,
  artGlassBody: Colors.card,
  artGlassEdge: Colors.water,
  artGlassWater: Colors.waterSecondary,
  artGlassRim: Colors.waterOther,
  artDropLeaf: Colors.waterSecondary,
  artDropLeafSmall: Colors.waterOther,
  artSpark: Colors.card,
  // Movement detail hero: a path with trees
  artTrailDisc: Colors.stepsTrack,
  artTrailHill: Colors.stepsMet,
  artTrailPath: Colors.stepsLight,
  artTrailSun: Colors.carbs,
  artTrailTree: Colors.stepsDark,
  artTrailSteps: Colors.steps,
  // Nutrition detail hero: a bowl
  nutriBowlDisc: S[200],
  nutriBowlPlate: Colors.card,
  nutriBowlRim: S[300],
  nutriBowlFood: CB[200],
  nutriLeaf: PR[500],
  nutriLeafStroke: PR[700],
  nutriBowlDot: CB[400],
  // Body detail hero: a scale
  bodyDash: Colors.weightSecondary,
  bodyArtDisc: Colors.weightBorder,
  bodyArtSun: Colors.card,
  bodyArtHill: Colors.weightSecondary,
  bodyArtScale: Colors.card,
  bodyArtScaleEdge: Colors.weight,
  bodyArtDial: Colors.weightTrack,
  bodyArtDialEdge: Colors.weightSecondary,
  bodyArtNeedle: Colors.weightDark,
  bodyArtFoot: Colors.weightBorder,
  bodyArtPlant: PR[500],
  // BMI band bar: four neutral-to-warm fills (labels and the marker carry the meaning)
  bodyBmiBand0: N[200],
  bodyBmiBand1: WT[100],
  bodyBmiBand2: WT[300],
  bodyBmiBand3: WT[500],
  bodyBmiPointer: Colors.textPrimary,
} as const;

export type InsightsCategory = 'nutrition' | 'hydration' | 'movement' | 'training' | 'body';

export interface InsightsCategoryTheme {
  /** Bars, lines, ring strokes and filled markers (at least 3:1 on white) */
  accent: string;
  /** Selected bar, coloured values and links used as text (at least 4.5:1 on white and on tint) */
  strong: string;
  /** Tracks, goal zone band, partial and stub fills, tiles on the tint */
  soft: string;
  /** Detail-page hero and tinted card background */
  tint: string;
  /** Dividers on the tint */
  line: string;
}

/**
 * Each habit has one colour family from `palette.ts`. `accent` is the lightest step at 3:1 on
 * white and on the tint; `strong` the lightest at 4.5:1 on white, tint and soft.
 */
export const InsightsCategoryColors: Record<InsightsCategory, InsightsCategoryTheme> = {
  nutrition: { accent: S[500], strong: S[700], soft: S[100], tint: S[50], line: S[200] },
  hydration: { accent: W[600], strong: W[700], soft: W[100], tint: W[50], line: W[200] },
  movement: { accent: ST[500], strong: ST[700], soft: ST[100], tint: ST[50], line: ST[200] },
  training: { accent: TR[500], strong: TR[600], soft: TR[100], tint: TR[50], line: TR[200] },
  body: { accent: WT[500], strong: WT[700], soft: WT[100], tint: WT[50], line: WT[200] },
};


/**
 * The Today "Body & activity" section. Steps, water and weight take their colours from
 * `InsightsCategoryColors`; this holds only what those do not cover: the forest training hero
 * and the four BMI scale bands. Contrast pairs are asserted in `todayBodyPalette.test.ts`.
 */
export const TodayBodyPalette = {
  // Training hero: deep forest surface, white headline, light sage for the rest
  heroBg: P[800],
  heroHeadline: '#FFFFFF',
  heroEyebrow: P[200],
  heroBody: P[200],
  heroButtonBg: P[100],
  heroButtonText: P[800],
  // Hero illustration (decorative, hidden from screen readers)
  heroArtDisc: P[700],
  heroArtRing: P[600],
  heroArtDash: P[300],
  heroArtHillBack: P[900],
  heroArtHillFront: P[700],
  heroArtLeaf: PR[400],
  heroArtBar: P[300],
  heroArtPlateBig: P[100],
  heroArtPlateSmall: P[300],
  heroArtSpark: P[200],
  // BMI scale: underweight, normal, overweight, obese. One plum ramp (the body colour family),
  // each band at least 3:1 on white; the marker and the labels carry the meaning.
  bmiBand0: WT[500],
  bmiBand1: WT[600],
  bmiBand2: WT[700],
  bmiBand3: WT[800],
} as const;
