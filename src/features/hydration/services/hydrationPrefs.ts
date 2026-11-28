import AsyncStorage from '@react-native-async-storage/async-storage';
import { ScopedStorage } from '@/services/storage/scopedStorage';
import { LegacyKeys, ScopedBases } from '@/services/storage/keys';
import { BEVERAGE_DEFINITIONS } from './beverages';

/** The glass size and drink the + button logs until the user picks another. */
export const DEFAULT_CUP_ML = 300;
export const DEFAULT_BEVERAGE = 'water';

/** Bounds for a custom container (and for a stored preset to be believed). */
export const CUSTOM_CUP_MIN_ML = 50;
export const CUSTOM_CUP_MAX_ML = 3000;

/** The built-in container sizes in the picker. */
export const CUP_PRESETS_ML: readonly number[] = [100, 125, 150, 200, 250, 300, 350, 400, 500, 600];

export interface CupPref {
  sizeMl: number;
  beverage: string;
}

export const DEFAULT_CUP_PREF: CupPref = { sizeMl: DEFAULT_CUP_ML, beverage: DEFAULT_BEVERAGE };

/** Reads the stored `{size, beverage}` JSON, falling back per field to the defaults. */
export function parseCupPref(raw: string | null): CupPref {
  if (!raw) return DEFAULT_CUP_PREF;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return DEFAULT_CUP_PREF;
    const { size, beverage } = parsed as { size?: unknown; beverage?: unknown };
    return {
      sizeMl: typeof size === 'number' && size > 0 ? size : DEFAULT_CUP_ML,
      beverage:
        typeof beverage === 'string' && BEVERAGE_DEFINITIONS.some(b => b.id === beverage)
          ? beverage
          : DEFAULT_BEVERAGE,
    };
  } catch {
    return DEFAULT_CUP_PREF; // corrupt value: start from the defaults
  }
}

/** Reads the stored custom sizes, dropping anything out of range. */
export function parseCustomPresets(raw: string | null): number[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (n): n is number => typeof n === 'number' && n >= CUSTOM_CUP_MIN_ML && n <= CUSTOM_CUP_MAX_ML
    );
  } catch {
    return []; // corrupt value: no custom sizes
  }
}

export const isValidCustomCup = (ml: number): boolean =>
  Number.isFinite(ml) && ml >= CUSTOM_CUP_MIN_ML && ml <= CUSTOM_CUP_MAX_ML;

/** The custom sizes plus `ml`, sorted; unchanged when `ml` is already a built-in or saved size. */
export function withCustomPreset(presets: number[], ml: number): number[] {
  if (CUP_PRESETS_ML.includes(ml) || presets.includes(ml)) return presets;
  return [...presets, ml].sort((a, b) => a - b);
}

/** Per-user storage; the old device-global values are copied over on first read. */
export async function loadCupPref(uid?: string): Promise<CupPref> {
  const raw = await ScopedStorage.getRawWithLegacy(
    ScopedBases.waterCupPref,
    uid,
    LegacyKeys.waterCupPref
  );
  return parseCupPref(raw);
}

export async function saveCupPref(pref: CupPref, uid?: string): Promise<void> {
  await AsyncStorage.setItem(
    ScopedStorage.getKey(ScopedBases.waterCupPref, uid),
    JSON.stringify({ size: pref.sizeMl, beverage: pref.beverage })
  );
}

export async function loadCustomPresets(uid?: string): Promise<number[]> {
  const raw = await ScopedStorage.getRawWithLegacy(
    ScopedBases.customCupPresets,
    uid,
    LegacyKeys.customCupPresets
  );
  return parseCustomPresets(raw);
}

export async function saveCustomPresets(presets: number[], uid?: string): Promise<void> {
  await AsyncStorage.setItem(
    ScopedStorage.getKey(ScopedBases.customCupPresets, uid),
    JSON.stringify(presets)
  );
}
