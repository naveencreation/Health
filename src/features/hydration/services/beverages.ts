/** The drinks the hydration tracker knows. Pure data: icons are drawn in components/beverageIcons. */
export interface BeverageDefinition {
  id: string;
  name: string;
  iconName: any;
  iconFamily: 'ionicons' | 'mci' | 'svg';
  color: string;
  bgColor: string;
  /** Share of the volume that counts toward the water goal (default 1); alcohol counts 0 */
  hydrationFactor?: number;
  /** Kept so old entries still show their name, but not offered in the picker */
  legacy?: boolean;
}

export const BEVERAGE_DEFINITIONS: BeverageDefinition[] = [
  {
    id: 'water',
    name: 'Water',
    iconName: 'water',
    iconFamily: 'svg',
    color: '#0284C7',
    bgColor: '#E0F2FE',
  },
  {
    id: 'coffee',
    name: 'Coffee',
    iconName: 'cafe-outline',
    iconFamily: 'ionicons',
    color: '#854D0E',
    bgColor: '#FEF3C7',
  },
  {
    id: 'tea',
    name: 'Tea',
    iconName: 'tea',
    iconFamily: 'mci',
    color: '#15803D',
    bgColor: '#DCFCE7',
  },
  {
    id: 'juice',
    name: 'Juice',
    iconName: 'cup-water',
    iconFamily: 'mci',
    color: '#EA580C',
    bgColor: '#FFEDD5',
  },
  {
    id: 'sport',
    name: 'Sport Drink',
    iconName: 'bottle-tonic-outline',
    iconFamily: 'mci',
    color: '#0284C7',
    bgColor: '#E0F2FE',
  },
  {
    id: 'coconut',
    name: 'Coconut Water',
    iconName: 'leaf-outline',
    iconFamily: 'ionicons',
    color: '#16A34A',
    bgColor: '#DCFCE7',
  },
  {
    id: 'smoothie',
    name: 'Smoothie',
    iconName: 'blender-outline',
    iconFamily: 'mci',
    color: '#9333EA',
    bgColor: '#F3E8FF',
  },
  {
    id: 'chocolate',
    name: 'Chocolate',
    iconName: 'coffee',
    iconFamily: 'mci',
    color: '#78350F',
    bgColor: '#FEF3C7',
  },
  {
    id: 'carbonated',
    name: 'Carbonated',
    iconName: 'glass-cocktail',
    iconFamily: 'mci',
    color: '#F97316',
    bgColor: '#FFEDD5',
    legacy: true,
  },
  {
    id: 'soda',
    name: 'Soda',
    iconName: 'glass-flute',
    iconFamily: 'mci',
    color: '#E11D48',
    bgColor: '#FFE4E6',
  },
  {
    id: 'wine',
    name: 'Wine',
    iconName: 'wine-outline',
    iconFamily: 'ionicons',
    color: '#9F1239',
    bgColor: '#FFE4E6',
    hydrationFactor: 0,
  },
  {
    id: 'beer',
    name: 'Beer',
    iconName: 'beer-outline',
    iconFamily: 'ionicons',
    color: '#D97706',
    bgColor: '#FEF9C3',
    hydrationFactor: 0,
  },
  {
    id: 'liquor',
    name: 'Liquor',
    iconName: 'bottle-tonic-plus-outline',
    iconFamily: 'mci',
    color: '#475569',
    bgColor: '#F1F5F9',
    hydrationFactor: 0,
  },
];

export const getBeverageConfig = (beverageId?: string): BeverageDefinition => {
  if (!beverageId) return BEVERAGE_DEFINITIONS[0];
  const found = BEVERAGE_DEFINITIONS.find(b => b.id.toLowerCase() === beverageId.toLowerCase());
  return found || BEVERAGE_DEFINITIONS[0];
};

export const getBeverageName = (beverageId?: string): string => {
  return getBeverageConfig(beverageId).name;
};

export const getBeverageBg = (beverageId?: string): string => {
  return getBeverageConfig(beverageId).bgColor;
};

/** Share (0..1) of a drink's volume that counts toward the water goal. */
export const getHydrationFactor = (beverageId?: string): number =>
  getBeverageConfig(beverageId).hydrationFactor ?? 1;

/** False for drinks that never count toward the water goal (alcohol). */
export const countsTowardWater = (beverageId?: string): boolean =>
  getHydrationFactor(beverageId) > 0;

/**
 * The day's water that counts toward the goal. Entries count by their drink's factor; water the
 * entries do not cover (older logs, merged totals) counts as plain water.
 */
export function effectiveWaterMl(
  log:
    { waterMl?: number; waterEntries?: { amountMl: number; beverageType?: string }[] } | undefined
): number {
  if (!log) return 0;
  const total = log.waterMl || 0;
  const entries = log.waterEntries;
  if (!entries || entries.length === 0) return total;
  let covered = 0;
  let counted = 0;
  entries.forEach(e => {
    const ml = e.amountMl || 0;
    covered += ml;
    counted += ml * getHydrationFactor(e.beverageType);
  });
  return Math.round(counted + Math.max(0, total - covered));
}

/** The drinks the pickers offer (legacy ids stay readable on old entries only). */
export const PICKABLE_BEVERAGES: BeverageDefinition[] = BEVERAGE_DEFINITIONS.filter(b => !b.legacy);
